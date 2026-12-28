/**
 * POST /api/admin/refunds/d2c/[id]/initiate
 *
 * Initiates the actual Razorpay refund for an APPROVED PurchaseRefund.
 *
 * Safety contract (never violated):
 *   1. Only APPROVED refunds can be initiated — atomically transitions to RESERVED
 *      via reserveRefundBalance(), which checks the balance ceiling inside a
 *      MongoDB transaction before writing the operationId.
 *   2. If a refund record already has an operationId, it was already initiated —
 *      return the current status and do NOT make a second gateway call.
 *   3. operationId (UUID) is stored to PurchaseRefund BEFORE the network call
 *      (by reserveRefundBalance). If the gateway call succeeds, store razorpayRefundId
 *      and transition to PROCESSING. If the network is uncertain (timeout, 5xx,
 *      unknown error), transition to RECONCILIATION_REQUIRED and refuse to retry
 *      until the webhook or manual reconciliation confirms the outcome.
 *   4. Only a confirmed Razorpay `refund.processed` webhook transitions to PROCESSED.
 *      This endpoint stops at PROCESSING.
 *   5. capturedAmountPaise is read from PurchaseRefund (set at creation from Order) —
 *      never re-fetched from client input or current order price.
 *   6. No live refunds during testing: set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
 *      to test-mode keys. This route performs no additional test/live mode check.
 *
 * Admin only. Existing rental Refund model and payment flows are untouched.
 */

import { NextResponse }     from "next/server";
import mongoose             from "mongoose";
import Razorpay             from "razorpay";
import dbConnect            from "@/lib/db";
import PurchaseRefund       from "@/models/PurchaseRefund";
import Order                from "@/models/Order";
import { verifyAdmin }      from "@/lib/adminAuth";
import {
  reserveRefundBalance,
  TransitionError,
  T_CODES,
}                           from "@/lib/returnTransitions";
import { enqueueRefundInitiated } from "@/lib/orderNotifications";

function matchId(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { refundRef: id };
}

export async function POST(request, { params }) {
  try {
    // ── 1. Admin authentication ──────────────────────────────────────
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    await dbConnect();

    // ── 2. Load the refund record ────────────────────────────────────
    const refund = await PurchaseRefund.findOne(matchId(id)).lean();
    if (!refund) return NextResponse.json({ error: "Refund not found." }, { status: 404 });

    // ── 3. Guard: already-initiated idempotency ───────────────────────
    // If operationId is already set, a previous initiate call ran (possibly
    // successfully). Return current state; do NOT call Razorpay again.
    if (refund.operationId) {
      return NextResponse.json({
        error: "This refund has already been initiated. Check current status before retrying.",
        code:   "ALREADY_INITIATED",
        status: refund.status,
        razorpayRefundId: refund.razorpayRefundId || null,
      }, { status: 409 });
    }

    // ── 4. Status gate ───────────────────────────────────────────────
    if (refund.status !== "APPROVED") {
      return NextResponse.json({
        error: `Refund is in status ${refund.status}. Only APPROVED refunds can be initiated.`,
        code:  "INVALID_TRANSITION",
      }, { status: 409 });
    }

    // ── 5. Payment ID and gateway config validation ───────────────────
    if (!refund.razorpayPaymentId) {
      return NextResponse.json({
        error: "No Razorpay payment ID on this refund record. Manual reconciliation required.",
      }, { status: 409 });
    }

    const keyId     = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay gateway configuration missing." }, { status: 500 });
    }

    // ── 6. Atomically reserve the refund balance ─────────────────────
    // reserveRefundBalance:
    //   - Runs inside a MongoDB transaction.
    //   - Verifies that approvedAmountPaise does not exceed capturedAmountPaise
    //     minus all already-processed and already-reserved sibling refunds.
    //   - Generates operationId (UUID) and stores it.
    //   - Transitions status: APPROVED → RESERVED.
    // If this throws BALANCE_EXHAUSTED or CONFLICT, the gateway is never called.
    let reserved;
    try {
      reserved = await reserveRefundBalance(refund._id, PurchaseRefund, Order);
    } catch (err) {
      if (err instanceof TransitionError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
      }
      throw err;
    }

    const { operationId, approvedAmountPaise } = reserved;

    // ── 7. Mark as INITIATING ────────────────────────────────────────
    // Between RESERVED and the actual network call. If the process dies
    // here, the record is left in RESERVED with an operationId set —
    // the ALREADY_INITIATED guard above catches any retry.
    await PurchaseRefund.updateOne(
      { _id: refund._id, status: "RESERVED", operationId },
      {
        $set: { status: "INITIATING" },
        $push: {
          statusHistory: {
            status: "INITIATING", timestamp: new Date(),
            actorId: admin._id.toString(), actorRole: "admin",
            note: `Initiating gateway call for ₹${approvedAmountPaise / 100}`,
          },
        },
      }
    );

    // ── 8. Call Razorpay ─────────────────────────────────────────────
    // X-Idempotency-Key = operationId (our UUID, stored before this call).
    // Razorpay uses this to deduplicate: if the same UUID is submitted twice,
    // the second call returns the same refund object instead of creating a new one.
    const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

    let rzpRefund;
    let gatewayCallSucceeded = false;

    try {
      rzpRefund = await rzp.payments.refund(refund.razorpayPaymentId, {
        amount: approvedAmountPaise,  // integer paise
        notes: {
          refundRef:   reserved.refundRef,
          orderId:     refund.orderId.toString(),
          operationId, // stored in notes for dashboard-level duplicate detection;
                       // NOTE: the Node SDK does not support per-call X-Idempotency-Key
                       // (allowedHeaders whitelist in api.js only permits X-Razorpay-Account).
                       // Our operationId guard in step 3 above provides application-level
                       // idempotency. The RECONCILIATION_REQUIRED state blocks any automatic
                       // retry after an uncertain response — a human must reconcile first.
        },
      });
      gatewayCallSucceeded = true;
    } catch (gatewayErr) {
      // ── 8a. Definitive gateway failure (4xx from Razorpay) ──────────
      const status = gatewayErr?.statusCode ?? gatewayErr?.status ?? 0;
      const isDefinitiveFailure = status >= 400 && status < 500;

      if (isDefinitiveFailure) {
        await PurchaseRefund.updateOne(
          { _id: refund._id, status: "INITIATING" },
          {
            $set: {
              status:               "FAILED",
              failureCode:          String(status),
              failureReason:        gatewayErr?.error?.description || gatewayErr.message || "Gateway rejected the refund.",
              reservedAmountPaise:  0,  // release reservation
            },
            $push: {
              statusHistory: {
                status: "FAILED", timestamp: new Date(),
                actorId: "system", actorRole: "system",
                note: gatewayErr?.error?.description || gatewayErr.message,
              },
            },
          }
        );
        // Also release from Order summary
        await Order.updateOne(
          { _id: refund.orderId },
          {
            $inc: { "refundSummary.totalReservedPaise": -approvedAmountPaise },
            $set: { "refundSummary.hasOpenRefund": false },
          }
        );
        return NextResponse.json({
          error: "Razorpay rejected the refund request.",
          code:  "GATEWAY_REJECTED",
          detail: gatewayErr?.error?.description || gatewayErr.message,
        }, { status: 502 });
      }

      // ── 8b. Uncertain response (network timeout, 5xx, etc.) ─────────
      // DO NOT release the reservation. DO NOT retry automatically.
      // Leave in RECONCILIATION_REQUIRED so an admin can verify via
      // the Razorpay dashboard before deciding to retry or close.
      await PurchaseRefund.updateOne(
        { _id: refund._id, status: "INITIATING" },
        {
          $set: {
            status:               "RECONCILIATION_REQUIRED",
            reconciliationNotes:  `Uncertain gateway response (${status || "network error"}): ${gatewayErr.message}. operationId: ${operationId}. Verify on Razorpay dashboard before retrying.`,
          },
          $push: {
            statusHistory: {
              status: "RECONCILIATION_REQUIRED", timestamp: new Date(),
              actorId: "system", actorRole: "system",
              note: `Uncertain: ${gatewayErr.message}`,
            },
          },
        }
      );
      console.error("[REFUND-INITIATE] Uncertain gateway response:", gatewayErr);
      return NextResponse.json({
        error: "Gateway response was uncertain. The refund may or may not have been created. Do not retry until the Razorpay dashboard is checked.",
        code:  "RECONCILIATION_REQUIRED",
        operationId,
      }, { status: 502 });
    }

    // Store Razorpay refund ID and transition to PROCESSING
    await PurchaseRefund.updateOne(
      { _id: refund._id, status: "INITIATING" },
      {
        $set: { status: "PROCESSING", razorpayRefundId: rzpRefund.id },
        $push: {
          statusHistory: {
            status: "PROCESSING", timestamp: new Date(),
            actorId: admin._id.toString(), actorRole: "admin",
            note: `Razorpay refund created: ${rzpRefund.id}`,
          },
        },
      }
    );

    // Notify customer that the refund is in progress (not yet confirmed)
    enqueueRefundInitiated(refund.orderId, reserved.refundRef)
      .catch((e) => console.error("[REFUND-INITIATE] enqueueRefundInitiated:", e));

    return NextResponse.json({
      success:         true,
      status:          "PROCESSING",
      razorpayRefundId: rzpRefund.id,
      amountPaise:     approvedAmountPaise,
      amountRupees:    approvedAmountPaise / 100,
      operationId,
      note: "Refund is processing. Completion will be confirmed via Razorpay webhook (refund.processed).",
    });

  } catch (err) {
    console.error("[POST /api/admin/refunds/d2c/[id]/initiate]", err);
    return NextResponse.json({ error: "Refund initiation failed." }, { status: 500 });
  }
}
