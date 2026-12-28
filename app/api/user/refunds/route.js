/**
 * GET /api/user/refunds
 *
 * Returns the authenticated customer's PurchaseRefund records.
 * Sensitive payment details (Razorpay IDs, amounts in paise) are
 * translated to customer-friendly formats.
 * Internal admin notes and gateway failure details are omitted.
 */

import { NextResponse }  from "next/server";
import { cookies }       from "next/headers";
import { verifyToken }   from "@/lib/jwt";
import dbConnect         from "@/lib/db";
import PurchaseRefund    from "@/models/PurchaseRefund";

const PAGE_SIZE = 8;

const REFUND_STATUS_LABELS = {
  PENDING_APPROVAL:        "Awaiting approval",
  APPROVED:                "Approved",
  RESERVED:                "Processing",
  INITIATING:              "Initiating refund",
  PROCESSING:              "Refund in progress",
  PROCESSED:               "Refunded",
  FAILED:                  "Refund failed",
  RECONCILIATION_REQUIRED: "Under review",
  REJECTED:                "Not approved",
};

export async function GET(request) {
  try {
    const token = (await cookies()).get("token")?.value;
    if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
    let decoded;
    try { decoded = verifyToken(token); }
    catch { return NextResponse.json({ error: "Session expired." }, { status: 401 }); }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));

    await dbConnect();

    const [refunds, total] = await Promise.all([
      PurchaseRefund.find({ userId: decoded.userId.toString() })
        .select("refundRef orderRef status requestedAmountPaise approvedAmountPaise actualRefundedPaise currency createdAt updatedAt")
        // Intentionally exclude: adminNotes, reconciliationNotes, failureReason, operationId, razorpayRefundId
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      PurchaseRefund.countDocuments({ userId: decoded.userId.toString() }),
    ]);

    return NextResponse.json({
      success: true,
      refunds: refunds.map((r) => ({
        refundRef:                r.refundRef,
        orderRef:                 r.orderRef,
        status:                   r.status,
        statusLabel:              REFUND_STATUS_LABELS[r.status] || r.status,
        requestedAmountRupees:    (r.requestedAmountPaise || 0) / 100,
        approvedAmountRupees:     r.approvedAmountPaise != null ? r.approvedAmountPaise / 100 : null,
        actualRefundedRupees:     r.actualRefundedPaise != null ? r.actualRefundedPaise / 100 : null,
        currency:                 r.currency,
        createdAt:                r.createdAt,
        updatedAt:                r.updatedAt,
        // Note on completed refunds
        ...(r.status === "PROCESSED" && r.actualRefundedPaise != null ? {
          refundCompletedNote: "Refund has been processed via your original payment method.",
        } : {}),
      })),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });
  } catch (err) {
    console.error("[GET /api/user/refunds]", err);
    return NextResponse.json({ error: "Could not load refund records." }, { status: 500 });
  }
}
