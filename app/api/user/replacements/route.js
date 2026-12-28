/**
 * GET /api/user/replacements
 *
 * Returns the authenticated customer's ReplacementRequest records.
 *
 * Phase 3 note: Replacement requests are created by admin approval of a
 * return request with resolution type REPLACEMENT. Customers cannot directly
 * create replacement requests — they submit a return request with
 * preferredResolution: "REPLACEMENT" and an admin then approves a replacement.
 *
 * Stock reservation is NOT implemented (Phase 2 limitation).
 * Replacement dispatch dates are NOT available without inventory management.
 */

import { NextResponse }   from "next/server";
import { cookies }        from "next/headers";
import { verifyToken }    from "@/lib/jwt";
import dbConnect          from "@/lib/db";
import ReplacementRequest from "@/models/ReplacementRequest";

const PAGE_SIZE = 8;

const REPLACEMENT_STATUS_LABELS = {
  REQUESTED:      "Requested",
  APPROVED:       "Approved",
  REJECTED:       "Not approved",
  STOCK_RESERVED: "Being prepared",
  DISPATCHED:     "Dispatched",
  DELIVERED:      "Delivered",
  FAILED:         "Could not be fulfilled",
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

    const [replacements, total] = await Promise.all([
      ReplacementRequest.find({ userId: decoded.userId.toString() })
        .select("replacementRequestId orderRef status replacementItems trackingRef dispatchedAt deliveredAt createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      ReplacementRequest.countDocuments({ userId: decoded.userId.toString() }),
    ]);

    return NextResponse.json({
      success: true,
      replacements: replacements.map((r) => ({
        replacementRequestId: r.replacementRequestId,
        orderRef:             r.orderRef,
        status:               r.status,
        statusLabel:          REPLACEMENT_STATUS_LABELS[r.status] || r.status,
        items: (r.replacementItems || []).map((i) => ({
          productName:              i.productName,
          sizeId:                   i.sizeId,
          requestedQty:             i.requestedQty,
          replacementProductName:   i.replacementProductName,
          replacementSizeId:        i.replacementSizeId,
        })),
        trackingRef:   r.trackingRef,
        dispatchedAt:  r.dispatchedAt,
        deliveredAt:   r.deliveredAt,
        createdAt:     r.createdAt,
        updatedAt:     r.updatedAt,
        // Phase 3 limitation note — no inventory management
        ...(["REQUESTED", "APPROVED"].includes(r.status) ? {
          availabilityNote: "Stock availability and dispatch timeline will be confirmed by our team.",
        } : {}),
      })),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });
  } catch (err) {
    console.error("[GET /api/user/replacements]", err);
    return NextResponse.json({ error: "Could not load replacement requests." }, { status: 500 });
  }
}
