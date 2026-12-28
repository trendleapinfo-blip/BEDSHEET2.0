/**
 * GET  /api/admin/returns/[id]  — single return request (full detail)
 * PUT  /api/admin/returns/[id]  — transition status + set admin fields
 *
 * PUT body:
 *   action: "APPROVE" | "REJECT" | "SCHEDULE_PICKUP" | "MARK_PICKED_UP"
 *           | "MARK_RECEIVED" | "PASS_INSPECTION" | "FAIL_INSPECTION"
 *           | "COMPLETE"
 *   adminNotes?      string
 *   rejectionReason? string
 *   approvedResolution? "REFUND" | "REPLACEMENT" | "PARTIAL_REFUND"
 *   inspectionNotes? string
 *
 * State-machine enforced via transitionReturnStatus — invalid transitions
 * return 409 instead of silently writing bad data.
 */
import { NextResponse }              from "next/server";
import dbConnect                     from "@/lib/db";
import ReturnRequest                 from "@/models/ReturnRequest";
import Order                         from "@/models/Order";
import PurchaseRefund                from "@/models/PurchaseRefund";
import { verifyAdmin }               from "@/lib/adminAuth";
import { transitionReturnStatus,
         TransitionError }           from "@/lib/returnTransitions";
import { calculateReturnRefund }     from "@/lib/refundCalculation";
import { nextRequestId }             from "@/lib/requestIdCounter";
import {
  enqueueReturnRequestApproved,
  enqueueReturnRequestRejected,
} from "@/lib/orderNotifications";

// Allowed predecessor states for each action
const TRANSITION_MAP = {
  APPROVE:          { to: "APPROVED",           from: ["REQUESTED", "UNDER_REVIEW"] },
  UNDER_REVIEW:     { to: "UNDER_REVIEW",        from: ["REQUESTED"] },
  REJECT:           { to: "REJECTED",            from: ["REQUESTED", "UNDER_REVIEW", "APPROVED", "INSPECTION_FAILED"] },
  SCHEDULE_PICKUP:  { to: "PICKUP_SCHEDULED",    from: ["APPROVED"] },
  MARK_PICKED_UP:   { to: "PICKED_UP",           from: ["PICKUP_SCHEDULED"] },
  MARK_RECEIVED:    { to: "RECEIVED",            from: ["PICKED_UP"] },
  START_INSPECTION: { to: "INSPECTION_PENDING",  from: ["RECEIVED"] },
  PASS_INSPECTION:  { to: "INSPECTION_PASSED",   from: ["INSPECTION_PENDING"] },
  FAIL_INSPECTION:  { to: "INSPECTION_FAILED",   from: ["INSPECTION_PENDING"] },
  RESOLUTION_PENDING: { to: "RESOLUTION_PENDING", from: ["INSPECTION_PASSED", "APPROVED"] },
  COMPLETE:         { to: "COMPLETED",           from: ["RESOLUTION_PENDING"] },
  CLOSE:            { to: "CLOSED",              from: ["COMPLETED", "REJECTED"] },
};

export async function GET(_req, { params }) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const { id } = await params;
    await dbConnect();

    const req = await ReturnRequest.findOne(
      mongoose_or_string(id)
    ).lean();
    if (!req) return NextResponse.json({ error: "Not found." }, { status: 404 });

    // Load linked refunds for financial context
    const refunds = await PurchaseRefund.find({ orderId: req.orderId })
      .select("refundRef status requestedAmountPaise approvedAmountPaise actualRefundedPaise reservedAmountPaise createdAt")
      .lean();

    // Load order for refund calc context
    const order = await Order.findById(req.orderId)
      .select("totalAmount finalPrice discount discountAllocation lineItems razorpayPaymentId paymentStatus")
      .lean();

    // Calculate current refund estimate from persisted order data
    let refundEstimate = null;
    if (order && req.preferredResolution === "REFUND") {
      try {
        const est = calculateReturnRefund({
          order,
          returnedItems: (req.returnedItems || []).map((i) => ({
            lineItemId:  i.lineItemId,
            requestedQty: i.requestedQty,
          })),
        });
        refundEstimate = {
          capturedPaise:          est.capturedPaise,
          capturedRupees:         est.capturedPaise / 100,
          grossReturnValuePaise:  est.grossReturnValuePaise,
          estimatedRefundPaise:   est.requestedRefundPaise,
          estimatedRefundRupees:  est.requestedRefundPaise / 100,
          requiresReconciliation: est.requiresReconciliation,
          breakdown:              est.breakdown,
        };
      } catch (e) {
        refundEstimate = { error: e.message };
      }
    }

    return NextResponse.json({ success: true, request: req, refunds, refundEstimate });
  } catch (err) {
    console.error("[GET /api/admin/returns/[id]]", err);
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

    const { action, adminNotes, rejectionReason, approvedResolution, inspectionNotes } = body;

    const transition = TRANSITION_MAP[action];
    if (!transition) {
      return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    await dbConnect();
    const extraSet = {};

    if (action === "APPROVE") {
      extraSet.adminApprovedBy = admin._id.toString();
      extraSet.adminApprovedAt = new Date();
      if (approvedResolution) extraSet.approvedResolution = approvedResolution;
    }
    if (action === "REJECT") {
      extraSet.adminRejectedBy = admin._id.toString();
      extraSet.adminRejectedAt = new Date();
      if (rejectionReason) extraSet.rejectionReason = rejectionReason;
    }
    if (adminNotes)      extraSet.adminNotes      = adminNotes;
    if (inspectionNotes) extraSet.inspectionNotes = inspectionNotes;
    if (action === "MARK_RECEIVED")     extraSet.receivedAt            = new Date();
    if (action === "PASS_INSPECTION" || action === "FAIL_INSPECTION") {
      extraSet.inspectionCompletedAt = new Date();
    }

    // For APPROVE → REFUND resolution: auto-create a PurchaseRefund record in PENDING_APPROVAL
    let purchaseRefund = null;
    if (action === "APPROVE") {
      const req = await ReturnRequest.findOne(mongoose_or_string(id)).lean();
      const order = req ? await Order.findById(req.orderId)
        .select("totalAmount finalPrice discount discountAllocation lineItems razorpayPaymentId paymentStatus")
        .lean() : null;

      const resolution = approvedResolution || req?.preferredResolution;
      if (resolution === "REFUND" && req && order) {
        // Only create if not already one for this return request
        const existing = await PurchaseRefund.findOne({ returnRequestId: req._id }).lean();
        if (!existing) {
          try {
            const est = calculateReturnRefund({
              order,
              returnedItems: (req.returnedItems || []).map((i) => ({
                lineItemId: i.lineItemId, requestedQty: i.requestedQty,
              })),
            });
            const refundRef = await nextRequestId("CR-REF");
            purchaseRefund = await PurchaseRefund.create({
              refundRef,
              orderId:              req.orderId,
              orderRef:             req.orderRef,
              userId:               req.userId,
              returnRequestId:      req._id,
              razorpayPaymentId:    req.razorpayPaymentId,
              capturedAmountPaise:  req.capturedAmountPaise,
              currency:             "INR",
              requestedAmountPaise: est.requestedRefundPaise,
              status:               "PENDING_APPROVAL",
              statusHistory: [{ status: "PENDING_APPROVAL", timestamp: new Date(), actorId: admin._id.toString(), actorRole: "admin", note: "Auto-created on return approval." }],
            });
          } catch (calcErr) {
            console.warn("[ADMIN RETURNS] Could not auto-create PurchaseRefund:", calcErr.message);
          }
        }
      }
    }

    const updated = await transitionReturnStatus(id, transition.to, {
      actorId:     admin._id.toString(),
      actorRole:   "admin",
      note:        adminNotes || rejectionReason || null,
      extraSet,
      fromStatuses: transition.from,
    });

    // Enqueue customer notification after committed transition
    if (action === "APPROVE" && updated?.returnRequestId) {
      enqueueReturnRequestApproved(updated.orderId, updated.returnRequestId)
        .catch((e) => console.error("[ADMIN-RETURNS] enqueueApproved:", e));
    }
    if (action === "REJECT" && updated?.returnRequestId) {
      enqueueReturnRequestRejected(updated.orderId, updated.returnRequestId)
        .catch((e) => console.error("[ADMIN-RETURNS] enqueueRejected:", e));
    }
    // Replacement dispatched notification
    if (action === "DISPATCHED" && updated?.replacementRequestId) {
      const { enqueueReplacementDispatched } = await import("@/lib/orderNotifications");
      enqueueReplacementDispatched(updated.orderId, updated.replacementRequestId?.toString())
        .catch((e) => console.error("[ADMIN-RETURNS] enqueueReplacement:", e));
    }

    return NextResponse.json({
      success: true,
      request:      updated,
      purchaseRefund: purchaseRefund || null,
    });
  } catch (err) {
    console.error("[PUT /api/admin/returns/[id]]", err);
    if (err instanceof TransitionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Helper: match by either MongoDB _id or human-readable returnRequestId
import mongoose from "mongoose";
function mongoose_or_string(id) {
  return mongoose.isValidObjectId(id)
    ? { _id: id }
    : { returnRequestId: id };
}
