/**
 * GET /api/admin/refunds/d2c/[id]  — single PurchaseRefund detail
 * PUT /api/admin/refunds/d2c/[id]  — approve amount or reject
 *
 * PUT body: { action: "APPROVE" | "REJECT", approvedAmountPaise?, adminNotes?, rejectionReason? }
 *
 * APPROVE: sets approvedAmountPaise, transitions PENDING_APPROVAL → APPROVED.
 *          Validates: approvedAmountPaise must be a positive integer ≤ requestedAmountPaise.
 *          Does NOT call Razorpay. Gateway call is Phase 4 (requires production testing).
 *
 * REJECT:  transitions to REJECTED. Releases any reservation.
 *
 * NOTE ON RAZORPAY REFUNDS (Phase 4):
 *   The actual `razorpay.payments.refund(paymentId, { amount })` call is intentionally
 *   deferred. When implemented it must:
 *     1. Transition to RESERVED via reserveRefundBalance() (atomic balance check)
 *     2. Generate operationId = randomUUID() and store it
 *     3. Call Razorpay with X-Idempotency-Key: operationId
 *     4. On success: transition to PROCESSING, store razorpayRefundId
 *     5. On timeout/uncertain: transition to RECONCILIATION_REQUIRED (do not retry)
 *     6. Confirm via webhook or polling → PROCESSED
 *   This file intentionally stops at APPROVED to prevent accidental live refunds.
 */
import { NextResponse }  from "next/server";
import mongoose          from "mongoose";
import dbConnect         from "@/lib/db";
import PurchaseRefund, {
  ACTIVE_REFUND_STATUSES,
}                        from "@/models/PurchaseRefund";
import Order             from "@/models/Order";
import { verifyAdmin }   from "@/lib/adminAuth";
import { TransitionError } from "@/lib/returnTransitions";

function matchId(id) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { refundRef: id };
}

export async function GET(_req, { params }) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    await dbConnect();
    const refund = await PurchaseRefund.findOne(matchId(id)).lean();
    if (!refund) return NextResponse.json({ error: "Not found." }, { status: 404 });

    // Load order for financial context
    const order = await Order.findById(refund.orderId)
      .select("bundleOrderId totalAmount finalPrice razorpayPaymentId paymentStatus")
      .lean();

    // Load any sibling refunds to show running balance
    const siblings = await PurchaseRefund.find({
      orderId: refund.orderId,
      _id: { $ne: refund._id },
    })
      .select("refundRef status requestedAmountPaise approvedAmountPaise actualRefundedPaise reservedAmountPaise")
      .lean();

    const totalProcessedPaise = siblings
      .filter((r) => r.status === "PROCESSED")
      .reduce((s, r) => s + (r.actualRefundedPaise || 0), 0);
    const totalReservedPaise = siblings
      .filter((r) => ACTIVE_REFUND_STATUSES.has(r.status) && r.status !== "PROCESSED")
      .reduce((s, r) => s + (r.reservedAmountPaise || 0), 0);

    return NextResponse.json({
      success: true,
      refund,
      order,
      balanceSummary: {
        capturedPaise:         refund.capturedAmountPaise,
        processedByOthersPaise: totalProcessedPaise,
        reservedByOthersPaise:  totalReservedPaise,
        availablePaise:         refund.capturedAmountPaise - totalProcessedPaise - totalReservedPaise,
      },
    });
  } catch (err) {
    console.error("[GET /api/admin/refunds/d2c/[id]]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    let body;
    try { body = await request.json(); }
    catch { return NextResponse.json({ error: "Invalid body." }, { status: 400 }); }

    const { action, approvedAmountPaise, adminNotes, rejectionReason } = body;
    if (!["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json({ error: "action must be APPROVE or REJECT." }, { status: 400 });
    }

    await dbConnect();
    const refund = await PurchaseRefund.findOne(matchId(id)).lean();
    if (!refund) return NextResponse.json({ error: "Not found." }, { status: 404 });

    if (refund.status !== "PENDING_APPROVAL") {
      return NextResponse.json({
        error: `Refund is in ${refund.status} status and cannot be ${action.toLowerCase()}d.`,
        code: "INVALID_TRANSITION",
      }, { status: 409 });
    }

    if (action === "APPROVE") {
      const amount = Number(approvedAmountPaise);
      if (!Number.isInteger(amount) || amount <= 0) {
        return NextResponse.json({ error: "approvedAmountPaise must be a positive integer." }, { status: 400 });
      }
      if (amount > refund.requestedAmountPaise) {
        return NextResponse.json({
          error: `approvedAmountPaise (${amount}) cannot exceed requestedAmountPaise (${refund.requestedAmountPaise}).`,
        }, { status: 400 });
      }
      if (amount > refund.capturedAmountPaise) {
        return NextResponse.json({
          error: `approvedAmountPaise (${amount}) cannot exceed capturedAmountPaise (${refund.capturedAmountPaise}).`,
        }, { status: 400 });
      }

      const updated = await PurchaseRefund.findOneAndUpdate(
        { ...matchId(id), status: "PENDING_APPROVAL" },
        {
          $set: {
            status:               "APPROVED",
            approvedAmountPaise:  amount,
            adminApprovedBy:      admin._id.toString(),
            adminApprovedAt:      new Date(),
            adminNotes:           adminNotes || null,
          },
          $push: {
            statusHistory: {
              status: "APPROVED", timestamp: new Date(),
              actorId: admin._id.toString(), actorRole: "admin",
              note: adminNotes || `Approved ₹${amount / 100}`,
            },
          },
        },
        { new: true }
      );

      if (!updated) {
        return NextResponse.json({ error: "Concurrent modification. Retry." }, { status: 409 });
      }

      return NextResponse.json({
        success: true,
        refund:  updated,
        note:    "Refund approved. Gateway initiation (Phase 4) will execute the actual Razorpay refund.",
      });
    }

    // REJECT
    const updated = await PurchaseRefund.findOneAndUpdate(
      { ...matchId(id), status: "PENDING_APPROVAL" },
      {
        $set: {
          status:          "REJECTED",
          adminRejectedBy: admin._id.toString(),
          adminRejectedAt: new Date(),
          rejectionReason: rejectionReason || null,
          adminNotes:      adminNotes || null,
        },
        $push: {
          statusHistory: {
            status: "REJECTED", timestamp: new Date(),
            actorId: admin._id.toString(), actorRole: "admin",
            note: rejectionReason || adminNotes || null,
          },
        },
      },
      { new: true }
    );
    if (!updated) {
      return NextResponse.json({ error: "Concurrent modification. Retry." }, { status: 409 });
    }
    return NextResponse.json({ success: true, refund: updated });
  } catch (err) {
    console.error("[PUT /api/admin/refunds/d2c/[id]]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
