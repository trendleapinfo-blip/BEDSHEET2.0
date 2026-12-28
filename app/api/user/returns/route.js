/**
 * GET  /api/user/returns   — paginated list of the authenticated user's return requests
 * POST /api/user/returns   — submit a new return request
 *
 * Evidence upload is NOT supported in Phase 3. Cloudinary upload preset is
 * unsigned and would make customer evidence publicly accessible. See Phase 3 report.
 * evidenceRefs is accepted as an empty array only.
 */

import { NextResponse }              from "next/server";
import { cookies }                   from "next/headers";
import { verifyToken }               from "@/lib/jwt";
import dbConnect                     from "@/lib/db";
import ReturnRequest                 from "@/models/ReturnRequest";
import { checkReturnEligibility }    from "@/lib/returnEligibility";
import { calculateReturnRefund }     from "@/lib/refundCalculation";
import { createReturnRequest }       from "@/lib/returnTransitions";
import { nextRequestId }             from "@/lib/requestIdCounter";
import {
  RETURN_REASONS,
  COMPANY_FAULT_REASONS,
  RETURN_STATUS_LABELS,
  RETURN_REASON_LABELS,
} from "@/lib/returnConstants";
import { rateLimit, getClientIp } from "@/lib/rateLimiter";

const PAGE_SIZE = 8;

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
      ReturnRequest.find({ userId: decoded.userId.toString() })
        .select("returnRequestId orderRef status returnReason preferredResolution approvedResolution shippingResponsibility returnWindowExpiresAt eligibilityStatus createdAt updatedAt returnedItems statusHistory")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      ReturnRequest.countDocuments({ userId: decoded.userId.toString() }),
    ]);

    return NextResponse.json({
      success: true,
      requests: requests.map(sanitizeReturnRequest),
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });
  } catch (err) {
    console.error("[GET /api/user/returns]", err);
    return NextResponse.json({ error: "Could not load return requests." }, { status: 500 });
  }
}

// ── POST ─────────────────────────────────────────────────────────────────────
export async function POST(request) {
  // Rate limit: max 5 return submissions per customer per 15 minutes
  const ip = getClientIp(request);
  const rl = rateLimit(ip, "return_submit", { limit: 5, windowSecs: 900 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before submitting another return request." },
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

    const {
      orderId,
      returnedItems,       // [{ lineItemId, requestedQty, reportedCondition }]
      returnReason,
      preferredResolution,
      customerNotes = null,
      _estimateOnly = false,  // if true: return estimate without creating a request
      // evidenceRefs intentionally ignored — upload not supported
    } = body;

    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json({ error: "orderId is required." }, { status: 400 });
    }

    // ── Run eligibility check (server-side, no client prices trusted) ──
    const eligibility = await checkReturnEligibility({
      orderId,
      authenticatedUserId: decoded.userId,
      returnedItems:       Array.isArray(returnedItems) ? returnedItems : [],
      returnReason,
      preferredResolution,
      customerNotes,
      evidenceRefs: [],
    });

    if (!eligibility.ok) {
      // MANUAL_REVIEW is a soft-block — allow submission, flag for admin
      if (eligibility.code !== "MANUAL_REVIEW") {
        return NextResponse.json(
          { error: eligibility.message, code: eligibility.code },
          { status: 422 }
        );
      }
    }

    // ── Calculate estimated refund (preview only — not committed) ──────
    let refundEstimate = null;
    const shouldCalcEstimate = (eligibility.ok || eligibility.code === "MANUAL_REVIEW")
                               && preferredResolution === "REFUND";
    if (shouldCalcEstimate) {
      try {
        const itemsToCalc = eligibility.validatedItems
          ? eligibility.validatedItems.map((i) => ({ lineItemId: i.lineItemId, requestedQty: i.requestedQty }))
          : (returnedItems || []).map((i) => ({ lineItemId: i.lineItemId, requestedQty: i.requestedQty }));
        if (itemsToCalc.length > 0 && eligibility.order) {
          const est = calculateReturnRefund({
            order:                    eligibility.order,
            returnedItems:            itemsToCalc,
            previouslyProcessedPaise: 0,
            previouslyReservedPaise:  0,
            shippingDeductionPaise:   0,
          });
          refundEstimate = {
            grossReturnValuePaise:  est.grossReturnValuePaise,
            grossReturnValueRupees: est.grossReturnValuePaise / 100,
            shippingDeductionPaise: est.shippingDeductionPaise,
            estimatedRefundPaise:   est.requestedRefundPaise,
            estimatedRefundRupees:  est.requestedRefundPaise / 100,
            requiresReconciliation: est.requiresReconciliation,
            breakdown:              est.breakdown,
            note: "This is an estimate only. Final refund amount will be confirmed after admin review.",
          };
        }
      } catch {
        // Non-fatal — submission proceeds; refund calculated at admin approval
      }
    }

    // ── Estimate-only: return preview without persisting ───────────────
    if (_estimateOnly === true) {
      return NextResponse.json({
        success: true,
        estimateOnly: true,
        refundEstimate,
        eligibilityStatus: eligibility.eligibilityStatus || eligibility.code,
        shippingResponsibility: eligibility.shippingResponsibility || "CUSTOMER",
      });
    }

    // ── Atomic create ──────────────────────────────────────────────────
    const returnRequestId = await nextRequestId("CR-RET");
    const created = await createReturnRequest(
      {
        ...eligibility,
        returnReason,
        preferredResolution,
        customerNotes,
        evidenceRefs: [],
      },
      returnRequestId,
      decoded.userId
    );

    return NextResponse.json({
      success: true,
      returnRequestId: created.returnRequestId,
      status:          created.status,
      statusLabel:     RETURN_STATUS_LABELS[created.status],
      shippingResponsibility: created.shippingResponsibility,
      shippingNote: created.shippingResponsibility === "COMPANY"
        ? "Free return pickup will be arranged by ClosetRush."
        : "Return shipping charges will be disclosed before the pickup is confirmed.",
      preferredResolution,
      refundEstimate,
      eligibilityStatus: eligibility.eligibilityStatus || eligibility.code,
      requiresManualReview: eligibility.requiresManualReview || false,
      message: "Your return request has been submitted and is under review.",
    }, { status: 201 });

  } catch (err) {
    console.error("[POST /api/user/returns]", err);
    if (err.code === "CONFLICT") {
      return NextResponse.json(
        { error: "A return request was already submitted for this order.", code: "ACTIVE_REQUEST_EXISTS" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Could not submit return request." }, { status: 500 });
  }
}

// ── Sanitize for customer response ───────────────────────────────────────────
function sanitizeReturnRequest(req) {
  return {
    returnRequestId:      req.returnRequestId,
    orderRef:             req.orderRef,
    status:               req.status,
    statusLabel:          RETURN_STATUS_LABELS[req.status] || req.status,
    returnReason:         req.returnReason,
    returnReasonLabel:    RETURN_REASON_LABELS[req.returnReason] || req.returnReason,
    preferredResolution:  req.preferredResolution,
    approvedResolution:   req.approvedResolution,
    shippingResponsibility: req.shippingResponsibility,
    returnWindowExpiresAt: req.returnWindowExpiresAt,
    eligibilityStatus:    req.eligibilityStatus,
    createdAt:            req.createdAt,
    updatedAt:            req.updatedAt,
    // Safe item summary — no internal admin notes or sensitive payment refs
    returnedItems: (req.returnedItems || []).map((i) => ({
      lineItemId:        i.lineItemId,
      productName:       i.productName,
      sizeId:            i.sizeId,
      requestedQty:      i.requestedQty,
      reportedCondition: i.reportedCondition,
      inspectedCondition: i.inspectedCondition, // may be null until inspection
    })),
    // Status history — actor details omitted for customer view
    statusHistory: (req.statusHistory || []).map((h) => ({
      status:    h.status,
      label:     RETURN_STATUS_LABELS[h.status] || h.status,
      timestamp: h.timestamp,
    })),
  };
}
