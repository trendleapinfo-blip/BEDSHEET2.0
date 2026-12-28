/**
 * GET  /api/user/cancellations   — paginated list of the customer's cancellation requests
 * POST /api/user/cancellations   — submit a pre-dispatch cancellation request
 *
 * Note: A cancellation request does NOT immediately cancel the order.
 * It enters REQUESTED status and requires admin approval.
 * The order is only cancelled and a refund initiated after admin approves.
 */

import { NextResponse }                   from "next/server";
import { cookies }                        from "next/headers";
import { verifyToken }                    from "@/lib/jwt";
import dbConnect                          from "@/lib/db";
import CancellationRequest                from "@/models/CancellationRequest";
import { checkCancellationEligibility }   from "@/lib/returnEligibility";
import { createCancellationRequest }      from "@/lib/returnTransitions";
import { calculateCancellationRefund }    from "@/lib/refundCalculation";
import { nextRequestId }                  from "@/lib/requestIdCounter";
import {
  CANCELLATION_REASONS,
  CANCELLATION_REASON_LABELS,
} from "@/lib/returnConstants";
import { rateLimit, getClientIp } from "@/lib/rateLimiter";

const PAGE_SIZE = 8;

const CANCELLATION_STATUS_LABELS = {
  REQUESTED:        "Request submitted",
  APPROVED:         "Approved",
  REJECTED:         "Not approved",
  REFUND_INITIATED: "Refund in progress",
  COMPLETED:        "Completed",
};

// ── GET ──────────────────────────────────────────────────────────────────────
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

    const [requests, total] = await Promise.all([
      CancellationRequest.find({ userId: decoded.userId.toString() })
        .select("cancellationRequestId orderRef status cancellationReason customerNotes capturedAmountPaise createdAt updatedAt statusHistory")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      CancellationRequest.countDocuments({ userId: decoded.userId.toString() }),
    ]);

    return NextResponse.json({
      success: true,
      requests: requests.map((r) => ({
        cancellationRequestId: r.cancellationRequestId,
        orderRef:             r.orderRef,
        status:               r.status,
        statusLabel:          CANCELLATION_STATUS_LABELS[r.status] || r.status,
        cancellationReason:   r.cancellationReason,
        reasonLabel:          CANCELLATION_REASON_LABELS[r.cancellationReason] || r.cancellationReason,
        customerNotes:        r.customerNotes,
        createdAt:            r.createdAt,
        updatedAt:            r.updatedAt,
        statusHistory: (r.statusHistory || []).map((h) => ({
          status:    h.status,
          label:     CANCELLATION_STATUS_LABELS[h.status] || h.status,
          timestamp: h.timestamp,
        })),
      })),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });
  } catch (err) {
    console.error("[GET /api/user/cancellations]", err);
    return NextResponse.json({ error: "Could not load cancellation requests." }, { status: 500 });
  }
}

// ── POST ─────────────────────────────────────────────────────────────────────
export async function POST(request) {
  const ip = getClientIp(request);
  const rl = rateLimit(ip, "cancellation_submit", { limit: 5, windowSecs: 900 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before submitting another request." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSecs) } }
    );
  }

  try {
    const token = (await cookies()).get("token")?.value;
    if (!token) return NextResponse.json({ error: "Please log in." }, { status: 401 });
    let decoded;
    try { decoded = verifyToken(token); }
    catch { return NextResponse.json({ error: "Session expired." }, { status: 401 }); }

    let body;
    try { body = await request.json(); }
    catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

    const { orderId, cancellationReason, customerNotes = null } = body;

    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json({ error: "orderId is required." }, { status: 400 });
    }

    // ── Eligibility check (server-side) ───────────────────────────────
    const eligibility = await checkCancellationEligibility({
      orderId,
      authenticatedUserId: decoded.userId,
      cancellationReason,
      customerNotes,
    });

    if (!eligibility.ok && eligibility.code !== "MANUAL_REVIEW") {
      return NextResponse.json(
        { error: eligibility.message, code: eligibility.code },
        { status: 422 }
      );
    }

    // ── Estimated refund preview ───────────────────────────────────────
    let refundEstimate = null;
    if (eligibility.ok || eligibility.code === "MANUAL_REVIEW") {
      try {
        const est = calculateCancellationRefund({
          order: eligibility.order,
        });
        refundEstimate = {
          estimatedRefundPaise:  est.requestedRefundPaise,
          estimatedRefundRupees: est.requestedRefundPaise / 100,
          capturedPaise:         est.capturedPaise,
          note: "Estimated full refund via original payment method. Subject to admin approval.",
        };
      } catch {
        // Non-fatal
      }
    }

    // ── Atomic create ──────────────────────────────────────────────────
    const cancellationRequestId = await nextRequestId("CR-CXL");
    const created = await createCancellationRequest(
      eligibility.order,
      cancellationRequestId,
      cancellationReason,
      customerNotes,
      decoded.userId
    );

    return NextResponse.json({
      success: true,
      cancellationRequestId: created.cancellationRequestId,
      status:      created.status,
      statusLabel: CANCELLATION_STATUS_LABELS[created.status],
      refundEstimate,
      requiresManualReview: eligibility.code === "MANUAL_REVIEW",
      message:
        "Your cancellation request has been submitted. " +
        "The order will not be cancelled until our team reviews and confirms your request.",
    }, { status: 201 });

  } catch (err) {
    console.error("[POST /api/user/cancellations]", err);
    if (err.code === "DISPATCH_CONFLICT") {
      return NextResponse.json(
        { error: "This order has already been dispatched and cannot be cancelled. Please use the return process instead.", code: "DISPATCH_CONFLICT" },
        { status: 409 }
      );
    }
    if (err.code === "CONFLICT") {
      return NextResponse.json(
        { error: "A cancellation request already exists for this order.", code: "ACTIVE_CANCELLATION_EXISTS" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Could not submit cancellation request." }, { status: 500 });
  }
}
