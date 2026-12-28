/**
 * POST /api/admin/refunds/d2c/[id]/reconcile
 *
 * Manually reconciles a PurchaseRefund that is stuck in
 * RECONCILIATION_REQUIRED or PROCESSING after an uncertain Razorpay response.
 *
 * This route is for human-initiated reconciliation only. It never automatically
 * retries a refund or makes write calls to Razorpay. It reads the payment's
 * refund list from the Razorpay API and matches by operationId stored in
 * refund notes — no network writes occur.
 *
 * Outcomes:
 *   CONFIRMED_PROCESSED  — Razorpay shows a matching refund in processed/normal state
 *                          → transitions record to PROCESSED, enqueues customer email
 *   CONFIRMED_FAILED     — Razorpay shows the matching refund as failed/cancelled
 *                          → transitions to FAILED, releases reservation
 *   PENDING_AT_GATEWAY   — Razorpay shows the refund exists but is still pending
 *                          → returns 202 with current gateway status; no DB change
 *   NOT_FOUND_AT_GATEWAY — No refund with matching operationId found on this payment
 *                          → returns 200 with notFound=true; admin can re-initiate
 *
 * Admin only. No live refund creation or mutation of Razorpay data.
 */

import { NextResponse }   from "next/server";
import mongoose           from "mongoose";
import Razorpay           from "razorpay";
import dbConnect          from "@/lib/db";
import PurchaseRefund     from "@/models/PurchaseRefund";
import Order              from "@/models/Order";
import { verifyAdmin }    from "@/lib/adminAuth";
import {
  enqueueRefundProcessed,
  enqueueRefundFailed,
}                         from "@/lib/orderNotifications";

const RECONCILABLE_STATUSES = new Set([
  "RECONCILIATION_REQUIRED",
  "PROCESSING",
]);

function matchId(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { refundRef: id };
}

export async function POST(request, { params }) {
  try {
    // ── 1. Auth ──────────────────────────────────────────────────────
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    await dbConnect();

    // ── 2. Load refund ───────────────────────────────────────────────
    const refund = await PurchaseRefund.findOne(matchId(id)).lean();
    if (!refund) {
      return NextResponse.json({ error: "Refund not found." }, { status: 404 });
    }

    if (!RECONCILABLE_STATUSES.has(refund.status)) {
      return NextResponse.json({
        error: `Refund is in status ${refund.status}. Only RECONCILIATION_REQUIRED or PROCESSING refunds can be reconciled.`,
        code: "NOT_RECONCILABLE",
        status: refund.status,
      }, { status: 409 });
    }

    if (!refund.operationId) {
      return NextResponse.json({
        error: "No operationId on this refund record. It was never initiated — no gateway refund to look up.",
        code: "NO_OPERATION_ID",
      }, { status: 409 });
    }

    if (!refund.razorpayPaymentId) {
      return NextResponse.json({
        error: "No razorpayPaymentId on this refund. Cannot look up gateway refunds.",
        code: "NO_PAYMENT_ID",
      }, { status: 409 });
    }

    // ── 3. Gateway config ────────────────────────────────────────────
    const keyId     = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay gateway configuration missing." }, { status: 500 });
    }

    const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

    // ── 4. Fetch refunds for this payment from Razorpay ──────────────
    // Razorpay: GET /v1/payments/:id/refunds
    // Returns up to 100 refunds. For D2C bedsheet orders, there will never
    // be more than a handful of refunds per payment.
    let rzpRefunds;
    try {
      const response = await rzp.payments.fetchMultipleRefund(refund.razorpayPaymentId, {
        count: 100,
      });
      rzpRefunds = response?.items ?? [];
    } catch (err) {
      console.error("[RECONCILE] Razorpay fetchMultipleRefund failed:", err);
      return NextResponse.json({
        error: "Could not fetch refunds from Razorpay. Check gateway credentials and payment ID.",
        detail: err?.error?.description || err.message,
      }, { status: 502 });
    }

    // ── 5. Match by operationId stored in refund notes ───────────────
    // The initiate route stores operationId in notes.operationId.
    const matchedRefund = rzpRefunds.find(
      (r) => r?.notes?.operationId === refund.operationId
    );

    if (!matchedRefund) {
      // No matching refund found in Razorpay's list for this payment.
      // This does NOT mean the gateway call definitively failed — it may still
      // be propagating, or the payment ID may be wrong, or the notes were not
      // stored correctly. Do not clear operationId, do not release the reservation,
      // and do not reset status. Leave the record in RECONCILIATION_REQUIRED so
      // an admin can verify on the Razorpay dashboard before taking any action.
      return NextResponse.json({
        outcome:     "NOT_FOUND_AT_GATEWAY",
        message:     "No refund matching this operationId was found on the Razorpay payment. The record remains in RECONCILIATION_REQUIRED. Verify manually on the Razorpay dashboard before re-initiating or closing this refund.",
        status:      refund.status,
        operationId: refund.operationId,
      });
    }

    const rzpStatus = matchedRefund.status; // "processed", "pending", "failed"

    // ── 6a. Still pending at gateway — do nothing, report back ───────
    if (rzpStatus === "pending") {
      return NextResponse.json({
        outcome:         "PENDING_AT_GATEWAY",
        message:         "Razorpay refund exists but is still pending. No changes made. Try again later or check the Razorpay dashboard.",
        gatewayStatus:   rzpStatus,
        razorpayRefundId: matchedRefund.id,
      }, { status: 202 });
    }

    // ── 6b. Confirmed processed ──────────────────────────────────────
    if (rzpStatus === "processed") {
      const actualPaise = matchedRefund.amount; // integer paise from Razorpay

      await PurchaseRefund.updateOne(
        { _id: refund._id },
        {
          $set: {
            status:               "PROCESSED",
            razorpayRefundId:     matchedRefund.id,
            actualRefundedPaise:  actualPaise,
            processedAt:          new Date(matchedRefund.created_at * 1000),
            reconciliationNotes:  `Reconciled ${new Date().toISOString()}: Razorpay confirms processed. refundId=${matchedRefund.id}`,
          },
          $push: {
            statusHistory: {
              status:    "PROCESSED",
              timestamp: new Date(),
              actorId:   admin._id.toString(),
              actorRole: "admin",
              note:      `Manual reconciliation confirmed PROCESSED. razorpayRefundId=${matchedRefund.id}`,
            },
          },
        }
      );

      // Release reserved amount from Order summary
      await Order.updateOne(
        { _id: refund.orderId },
        {
          $inc: {
            "refundSummary.totalReservedPaise":  -refund.approvedAmountPaise,
            "refundSummary.totalRefundedPaise":  actualPaise,
          },
          $set: { "refundSummary.hasOpenRefund": false },
        }
      );

      enqueueRefundProcessed(refund.orderId, refund.refundRef)
        .catch((e) => console.error("[RECONCILE] enqueueRefundProcessed:", e));

      return NextResponse.json({
        outcome:          "CONFIRMED_PROCESSED",
        message:          "Refund confirmed as processed by Razorpay. Customer notification enqueued.",
        status:           "PROCESSED",
        razorpayRefundId: matchedRefund.id,
        actualRefundedPaise: actualPaise,
        actualRefundedRupees: actualPaise / 100,
      });
    }

    // ── 6c. Confirmed failed / cancelled ────────────────────────────
    // Any status other than "processed" or "pending" is treated as failed.
    await PurchaseRefund.updateOne(
      { _id: refund._id },
      {
        $set: {
          status:               "FAILED",
          razorpayRefundId:     matchedRefund.id,
          failureReason:        `Gateway status: ${rzpStatus}`,
          reservedAmountPaise:  0,  // release reservation
          reconciliationNotes:  `Reconciled ${new Date().toISOString()}: Razorpay status=${rzpStatus}. refundId=${matchedRefund.id}`,
        },
        $push: {
          statusHistory: {
            status:    "FAILED",
            timestamp: new Date(),
            actorId:   admin._id.toString(),
            actorRole: "admin",
            note:      `Manual reconciliation: gateway status=${rzpStatus}`,
          },
        },
      }
    );

    // Release reservation from Order summary
    await Order.updateOne(
      { _id: refund.orderId },
      {
        $inc: { "refundSummary.totalReservedPaise": -refund.approvedAmountPaise },
        $set: { "refundSummary.hasOpenRefund": false },
      }
    );

    enqueueRefundFailed(refund.orderId, refund.refundRef)
      .catch((e) => console.error("[RECONCILE] enqueueRefundFailed:", e));

    return NextResponse.json({
      outcome:          "CONFIRMED_FAILED",
      message:          "Razorpay refund is in a failed state. Reservation released. Customer notification enqueued.",
      status:           "FAILED",
      razorpayRefundId: matchedRefund.id,
      gatewayStatus:    rzpStatus,
    });

  } catch (err) {
    console.error("[POST /api/admin/refunds/d2c/[id]/reconcile]", err);
    return NextResponse.json({ error: "Reconciliation failed." }, { status: 500 });
  }
}
