/**
 * GET /api/admin/cancellations/[id]
 * PUT /api/admin/cancellations/[id]
 *
 * PUT body: { action: "APPROVE" | "REJECT", adminNotes?, rejectionReason? }
 *
 * APPROVE: transitions to APPROVED. Admin must separately approve a PurchaseRefund
 *          (auto-created for the full captured amount).
 * REJECT:  transitions to REJECTED, releases the cancellation lock on the Order.
 */
import { NextResponse }             from "next/server";
import mongoose                     from "mongoose";
import dbConnect                    from "@/lib/db";
import CancellationRequest          from "@/models/CancellationRequest";
import Order                        from "@/models/Order";
import PurchaseRefund               from "@/models/PurchaseRefund";
import { verifyAdmin }              from "@/lib/adminAuth";
import { transitionCancellationStatus,
         TransitionError }          from "@/lib/returnTransitions";
import { calculateCancellationRefund } from "@/lib/refundCalculation";
import { nextRequestId }            from "@/lib/requestIdCounter";
import {
  enqueueCancellationApproved,
  enqueueCancellationRejected,
} from "@/lib/orderNotifications";

function matchId(id) {
  return mongoose.isValidObjectId(id)
    ? { _id: id }
    : { cancellationRequestId: id };
}

export async function GET(_req, { params }) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    await dbConnect();
    const req = await CancellationRequest.findOne(matchId(id)).lean();
    if (!req) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const order = await Order.findById(req.orderId)
      .select("status dispatchedAt totalAmount finalPrice razorpayPaymentId paymentStatus bundleOrderId")
      .lean();

    const refunds = await PurchaseRefund.find({ cancellationRequestId: req._id })
      .select("refundRef status requestedAmountPaise approvedAmountPaise actualRefundedPaise createdAt")
      .lean();

    return NextResponse.json({ success: true, request: req, order, refunds });
  } catch (err) {
    console.error("[GET /api/admin/cancellations/[id]]", err);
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

    const { action, adminNotes, rejectionReason } = body;
    if (!["APPROVE", "REJECT"].includes(action)) {
      return NextResponse.json({ error: "action must be APPROVE or REJECT." }, { status: 400 });
    }

    await dbConnect();
    const req = await CancellationRequest.findOne(matchId(id)).lean();
    if (!req) return NextResponse.json({ error: "Not found." }, { status: 404 });

    const extraSet = {};
    let purchaseRefund = null;

    if (action === "APPROVE") {
      extraSet.adminApprovedBy = admin._id.toString();
      extraSet.adminApprovedAt = new Date();
      if (adminNotes) extraSet.adminNotes = adminNotes;

      // Auto-create PurchaseRefund for full amount if not already present
      const existing = await PurchaseRefund.findOne({ cancellationRequestId: req._id }).lean();
      if (!existing) {
        const order = await Order.findById(req.orderId)
          .select("totalAmount finalPrice")
          .lean();
        if (order) {
          try {
            const est = calculateCancellationRefund({ order });
            const refundRef = await nextRequestId("CR-REF");
            purchaseRefund = await PurchaseRefund.create({
              refundRef,
              orderId:               req.orderId,
              orderRef:              req.orderRef,
              userId:                req.userId,
              cancellationRequestId: req._id,
              razorpayPaymentId:     req.razorpayPaymentId,
              capturedAmountPaise:   req.capturedAmountPaise,
              currency:              "INR",
              requestedAmountPaise:  est.requestedRefundPaise,
              status:                "PENDING_APPROVAL",
              statusHistory: [{
                status: "PENDING_APPROVAL", timestamp: new Date(),
                actorId: admin._id.toString(), actorRole: "admin",
                note: "Auto-created on cancellation approval.",
              }],
            });
          } catch (e) {
            console.warn("[ADMIN CANCELLATION] PurchaseRefund create failed:", e.message);
          }
        }
      }

      // Release the cancellation lock on the Order and mark CANCELLED
      await Order.updateOne(
        { _id: req.orderId },
        { $set: {
          status: "CANCELLED",
          "cancellationSummary.hasActiveRequest": false,
          "cancellationSummary.cancelledAt": new Date(),
        }}
      );
    }

    if (action === "REJECT") {
      extraSet.adminRejectedBy = admin._id.toString();
      extraSet.adminRejectedAt = new Date();
      if (rejectionReason) extraSet.rejectionReason = rejectionReason;
      if (adminNotes) extraSet.adminNotes = adminNotes;
      // Release the lock so the customer can try again (e.g. already dispatched — edge case)
      await Order.updateOne(
        { _id: req.orderId },
        { $set: { "cancellationSummary.hasActiveRequest": false } }
      );
    }

    const toStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const updated  = await transitionCancellationStatus(id, toStatus, {
      actorId:  admin._id.toString(),
      note:     adminNotes || rejectionReason || null,
      extraSet,
      fromStatuses: ["REQUESTED"],
    });

    // Notify customer after committed transition
    if (updated?.cancellationRequestId) {
      const notifyFn = action === "APPROVE" ? enqueueCancellationApproved : enqueueCancellationRejected;
      notifyFn(updated.orderId, updated.cancellationRequestId)
        .catch((e) => console.error("[ADMIN-CANCELLATIONS] notify:", e));
    }

    return NextResponse.json({ success: true, request: updated, purchaseRefund: purchaseRefund || null });
  } catch (err) {
    console.error("[PUT /api/admin/cancellations/[id]]", err);
    if (err instanceof TransitionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}