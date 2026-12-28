/**
 * GET /api/user/returns/[id]
 *
 * Returns a single return request by returnRequestId,
 * enforcing ownership so customers can only see their own requests.
 */

import { NextResponse } from "next/server";
import { cookies }      from "next/headers";
import { verifyToken }  from "@/lib/jwt";
import dbConnect        from "@/lib/db";
import ReturnRequest    from "@/models/ReturnRequest";
import { RETURN_STATUS_LABELS, RETURN_REASON_LABELS } from "@/lib/returnConstants";

export async function GET(_request, { params }) {
  try {
    const token = (await cookies()).get("token")?.value;
    if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
    let decoded;
    try { decoded = verifyToken(token); }
    catch { return NextResponse.json({ error: "Session expired." }, { status: 401 }); }

    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Invalid request identifier." }, { status: 400 });
    }

    await dbConnect();

    // Find by either the human-readable returnRequestId or the MongoDB _id
    const req = await ReturnRequest.findOne({
      $or: [
        { returnRequestId: id },
        // Allow lookup by _id only if it looks like a valid ObjectId
        ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      ],
      userId: decoded.userId.toString(), // ownership enforced here
    })
      .select("-adminNotes -inspectionNotes") // hide internal admin fields
      .lean();

    if (!req) {
      return NextResponse.json({ error: "Return request not found." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      request: {
        returnRequestId:    req.returnRequestId,
        orderRef:           req.orderRef,
        status:             req.status,
        statusLabel:        RETURN_STATUS_LABELS[req.status] || req.status,
        returnReason:       req.returnReason,
        returnReasonLabel:  RETURN_REASON_LABELS[req.returnReason] || req.returnReason,
        preferredResolution: req.preferredResolution,
        approvedResolution:  req.approvedResolution,
        shippingResponsibility: req.shippingResponsibility,
        returnWindowExpiresAt: req.returnWindowExpiresAt,
        eligibilityStatus:  req.eligibilityStatus,
        customerNotes:      req.customerNotes,
        createdAt:          req.createdAt,
        updatedAt:          req.updatedAt,
        returnedItems: (req.returnedItems || []).map((i) => ({
          lineItemId:         i.lineItemId,
          productName:        i.productName,
          sizeId:             i.sizeId,
          requestedQty:       i.requestedQty,
          reportedCondition:  i.reportedCondition,
          inspectedCondition: i.inspectedCondition,
          inspectedQty:       i.inspectedQty,
        })),
        statusHistory: (req.statusHistory || []).map((h) => ({
          status:    h.status,
          label:     RETURN_STATUS_LABELS[h.status] || h.status,
          timestamp: h.timestamp,
        })),
      },
    });
  } catch (err) {
    console.error("[GET /api/user/returns/[id]]", err);
    return NextResponse.json({ error: "Could not load return request." }, { status: 500 });
  }
}
