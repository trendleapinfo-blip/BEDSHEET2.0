/**
 * Server-side D2C return and cancellation eligibility.
 *
 * Never trusts client-supplied pricing, payment status,
 * order ownership, quantities or delivery timestamps.
 */

import mongoose from "mongoose";
import Order from "@/models/Order";
import ReturnRequest from "@/models/ReturnRequest";
import CancellationRequest from "@/models/CancellationRequest";

import {
  RETURN_REASONS,
  COMPANY_FAULT_REASONS,
  TERMINAL_RETURN_STATUSES,
  CANCELLATION_REASONS,
  RETURN_WINDOW_DAYS,
  RETURN_WINDOW_MS,
  MAX_EVIDENCE_REFS,
  RETURN_POLICY_VERSION,
} from "@/lib/returnConstants";

export const POLICY_VERSION = RETURN_POLICY_VERSION;

export {
  RETURN_WINDOW_DAYS,
  RETURN_WINDOW_MS,
};

export const ELIGIBILITY_CODES = Object.freeze({
  OK: "OK",
  MANUAL_REVIEW: "MANUAL_REVIEW",
  NOT_AUTHENTICATED: "NOT_AUTHENTICATED",
  ORDER_NOT_FOUND: "ORDER_NOT_FOUND",
  NOT_BUY_ORDER: "NOT_BUY_ORDER",
  PAYMENT_NOT_CAPTURED: "PAYMENT_NOT_CAPTURED",
  INVALID_LINE_ITEM: "INVALID_LINE_ITEM",
  INVALID_QUANTITY: "INVALID_QUANTITY",
  NOT_DELIVERED: "NOT_DELIVERED",
  WINDOW_EXPIRED: "WINDOW_EXPIRED",
  ACTIVE_REQUEST_EXISTS: "ACTIVE_REQUEST_EXISTS",
  QUANTITY_EXCEEDED: "QUANTITY_EXCEEDED",
  INVALID_REASON: "INVALID_REASON",
  CONDITION_REQUIRED: "CONDITION_REQUIRED",
  INVALID_RESOLUTION: "INVALID_RESOLUTION",
  NOT_DISPATCHABLE: "NOT_DISPATCHABLE",
  ALREADY_CANCELLED: "ALREADY_CANCELLED",
  ACTIVE_CANCELLATION_EXISTS: "ACTIVE_CANCELLATION_EXISTS",
  INVALID_INPUT: "INVALID_INPUT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});

function eligible(data) {
  return {
    ok: true,
    code: ELIGIBILITY_CODES.OK,
    ...data,
  };
}

function ineligible(code, message, data = {}) {
  return {
    ok: false,
    code,
    message,
    ...data,
  };
}

function manualReview(message, data = {}) {
  return {
    ok: false,
    code: ELIGIBILITY_CODES.MANUAL_REVIEW,
    message,
    requiresManualReview: true,
    ...data,
  };
}

function isValidObjectId(id) {
  return (
    typeof id === "string" &&
    mongoose.isValidObjectId(id)
  );
}

function isPositiveInteger(n) {
  return Number.isInteger(n) && n > 0;
}

function getReturnWindowExpiry(deliveredAt) {
  return new Date(
    deliveredAt.getTime() + RETURN_WINDOW_MS
  );
}

function conditionRequirementMet(
  returnReason,
  reportedConditions
) {
  const requiresUnopened = new Set([
    RETURN_REASONS.CHANGE_OF_MIND,
    RETURN_REASONS.WRONG_SIZE_SELECTED,
  ]);

  if (!requiresUnopened.has(returnReason)) {
    return true;
  }

  return reportedConditions.every(
    (condition) => condition === "UNOPENED"
  );
}

// Load order and verify ownership.
export async function loadAndVerifyOrder(
  orderId,
  authenticatedUserId
) {
  if (!authenticatedUserId) {
    return ineligible(
      ELIGIBILITY_CODES.NOT_AUTHENTICATED,
      "Authentication required."
    );
  }

  if (!isValidObjectId(orderId)) {
    return ineligible(
      ELIGIBILITY_CODES.ORDER_NOT_FOUND,
      "Invalid order identifier."
    );
  }

  let order;

  try {
    order = await Order.findById(orderId).lean();
  } catch {
    return ineligible(
      ELIGIBILITY_CODES.INTERNAL_ERROR,
      "Order lookup failed."
    );
  }

  if (!order) {
    return ineligible(
      ELIGIBILITY_CODES.ORDER_NOT_FOUND,
      "Order not found."
    );
  }

  // Strict ownership verification.
  if (
    !order.userId ||
    order.userId.toString() !== authenticatedUserId.toString()
  ) {
    return ineligible(
      ELIGIBILITY_CODES.ORDER_NOT_FOUND,
      "Order not found."
    );
  }

  return {
    ok: true,
    order,
  };
}

// Return and replacement eligibility.
export async function checkReturnEligibility({
  orderId,
  authenticatedUserId,
  returnedItems,
  returnReason,
  preferredResolution,
  customerNotes = null,
  evidenceRefs = [],
}) {
  // 1. Validate input.
  if (
    !Array.isArray(returnedItems) ||
    returnedItems.length === 0
  ) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_INPUT,
      "At least one item must be specified."
    );
  }

  if (!Object.values(RETURN_REASONS).includes(returnReason)) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_REASON,
      `Invalid return reason: ${returnReason}`
    );
  }

  if (
    !["REFUND", "REPLACEMENT"].includes(preferredResolution)
  ) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_RESOLUTION,
      "Resolution must be REFUND or REPLACEMENT."
    );
  }

  if (
    !Array.isArray(evidenceRefs) ||
    evidenceRefs.length > MAX_EVIDENCE_REFS
  ) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_INPUT,
      `Maximum ${MAX_EVIDENCE_REFS} evidence references allowed.`
    );
  }

  // 2. Verify order ownership.
  const orderResult = await loadAndVerifyOrder(
    orderId,
    authenticatedUserId
  );

  if (!orderResult.ok) {
    return orderResult;
  }

  const { order } = orderResult;

  // 3. Only direct purchase orders are eligible.
  if (order.orderType !== "BUY") {
    return ineligible(
      ELIGIBILITY_CODES.NOT_BUY_ORDER,
      "Return requests are only available for direct purchases, not rental subscriptions."
    );
  }

  // 4. Verify captured payment.
  if (order.paymentStatus !== "CAPTURED") {
    return ineligible(
      ELIGIBILITY_CODES.PAYMENT_NOT_CAPTURED,
      "Return requests require a confirmed captured payment."
    );
  }

  if (!order.razorpayPaymentId) {
    return ineligible(
      ELIGIBILITY_CODES.PAYMENT_NOT_CAPTURED,
      "Payment reference is missing from this order. Manual review required."
    );
  }

  // 5. Verify delivery.
  if (order.status !== "DELIVERED") {
    return ineligible(
      ELIGIBILITY_CODES.NOT_DELIVERED,
      "Return requests can only be submitted after confirmed delivery."
    );
  }

  if (!order.deliveredAt) {
    return manualReview(
      "Delivery timestamp is not recorded for this order. " +
        "Return eligibility requires manual verification by our team.",
      {
        eligibilityStatus: "MANUAL_REVIEW",
        order: {
          _id: order._id,
          bundleOrderId: order.bundleOrderId,
        },
      }
    );
  }

  // 6. Verify the 7-day return window.
  const now = new Date();

  const returnWindowExpiry = getReturnWindowExpiry(
    order.deliveredAt
  );

  if (now > returnWindowExpiry) {
    return ineligible(
      ELIGIBILITY_CODES.WINDOW_EXPIRED,
      `The return window for this order closed on ${
        returnWindowExpiry.toISOString().slice(0, 10)
      }.`,
      {
        returnWindowExpiresAt: returnWindowExpiry,
      }
    );
  }

  // 7. Prevent duplicate active return requests.
  if (order.returnSummary?.hasActiveRequest) {
    return ineligible(
      ELIGIBILITY_CODES.ACTIVE_REQUEST_EXISTS,
      "An active return request already exists for this order."
    );
  }

  const existingReturn = await ReturnRequest.findOne({
    orderId: order._id,
    status: {
      $nin: Array.from(TERMINAL_RETURN_STATUSES),
    },
  })
    .select("_id status")
    .lean();

  if (existingReturn) {
    return ineligible(
      ELIGIBILITY_CODES.ACTIVE_REQUEST_EXISTS,
      "An active return request already exists for this order."
    );
  }

  // 8. Validate requested line items.
  const lineItemMap = new Map();

  for (const li of order.lineItems || []) {
    if (!li.lineItemId) {
      continue;
    }

    if (lineItemMap.has(li.lineItemId)) {
      const existing = lineItemMap.get(li.lineItemId);

      lineItemMap.set(li.lineItemId, {
        ...existing,
        qty: existing.qty + li.qty,
      });
    } else {
      lineItemMap.set(li.lineItemId, li);
    }
  }

  if (lineItemMap.size === 0) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_LINE_ITEM,
      "Order line item data is incomplete. Manual review required."
    );
  }

  const validatedItems = [];
  const lineItemIdsSeen = new Set();

  for (const item of returnedItems) {
    const {
      lineItemId,
      requestedQty,
      reportedCondition,
    } = item;

    if (!lineItemId || typeof lineItemId !== "string") {
      return ineligible(
        ELIGIBILITY_CODES.INVALID_LINE_ITEM,
        "lineItemId is required for each returned item."
      );
    }

    if (lineItemIdsSeen.has(lineItemId)) {
      return ineligible(
        ELIGIBILITY_CODES.INVALID_LINE_ITEM,
        `Duplicate lineItemId in request: ${lineItemId}`
      );
    }

    lineItemIdsSeen.add(lineItemId);

    const orderItem = lineItemMap.get(lineItemId);

    if (!orderItem) {
      return ineligible(
        ELIGIBILITY_CODES.INVALID_LINE_ITEM,
        `Line item not found in order: ${lineItemId}`
      );
    }

    if (!isPositiveInteger(requestedQty)) {
      return ineligible(
        ELIGIBILITY_CODES.INVALID_QUANTITY,
        `requestedQty must be a positive integer for item: ${lineItemId}`
      );
    }

    const previouslyReturned =
      (
        order.returnSummary?.returnedQty instanceof Map
          ? order.returnSummary.returnedQty.get(lineItemId)
          : order.returnSummary?.returnedQty?.[lineItemId]
      ) || 0;

    const maxReturnable =
      orderItem.qty - previouslyReturned;

    if (requestedQty > maxReturnable) {
      return ineligible(
        ELIGIBILITY_CODES.QUANTITY_EXCEEDED,
        `Requested quantity (${requestedQty}) exceeds returnable quantity (${maxReturnable}) for item: ${lineItemId}`
      );
    }

    const validConditions = [
      "UNOPENED",
      "OPENED_UNUSED",
      "USED_UNDAMAGED",
      "DAMAGED",
    ];

    if (!validConditions.includes(reportedCondition)) {
      return ineligible(
        ELIGIBILITY_CODES.CONDITION_REQUIRED,
        `reportedCondition must be one of: ${
          validConditions.join(", ")
        }`
      );
    }

    validatedItems.push({
      lineItemId,
      productId: orderItem.productId,
      productName: orderItem.productName,
      sizeId: orderItem.sizeId,
      originalQty: orderItem.qty,
      unitPriceRupees: orderItem.unitPriceRupees,
      lineTotalRupees: orderItem.lineTotalRupees,
      requestedQty,
      reportedCondition,
    });
  }

  // 9. Enforce unopened-product restrictions.
  const reportedConditions = validatedItems.map(
    (item) => item.reportedCondition
  );

  if (
    !conditionRequirementMet(
      returnReason,
      reportedConditions
    )
  ) {
    return ineligible(
      ELIGIBILITY_CODES.CONDITION_REQUIRED,
      "Change-of-mind and wrong-size-selected returns require all items to be UNOPENED."
    );
  }

  // 10. Determine shipping responsibility.
  const shippingResponsibility =
    COMPANY_FAULT_REASONS.has(returnReason)
      ? "COMPANY"
      : "CUSTOMER";

  return eligible({
    order,
    validatedItems,
    eligibilityStatus: "ELIGIBLE",
    shippingResponsibility,
    returnWindowExpiresAt: returnWindowExpiry,
    policyVersion: POLICY_VERSION,
  });
}

// Independent cancellation eligibility.
export async function checkCancellationEligibility({
  orderId,
  authenticatedUserId,
  cancellationReason,
  customerNotes = null,
}) {
  // 1. Validate cancellation reason.
  if (
    !Object.values(CANCELLATION_REASONS).includes(
      cancellationReason
    )
  ) {
    return ineligible(
      ELIGIBILITY_CODES.INVALID_REASON,
      `Invalid cancellation reason: ${cancellationReason}`
    );
  }

  // 2. Verify order ownership.
  const orderResult = await loadAndVerifyOrder(
    orderId,
    authenticatedUserId
  );

  if (!orderResult.ok) {
    return orderResult;
  }

  const { order } = orderResult;

  // 3. Only direct purchases.
  if (order.orderType !== "BUY") {
    return ineligible(
      ELIGIBILITY_CODES.NOT_BUY_ORDER,
      "Cancellation for rental subscriptions uses a separate flow."
    );
  }

  // 4. Prevent cancellation of already cancelled orders.
  if (order.status === "CANCELLED") {
    return ineligible(
      ELIGIBILITY_CODES.ALREADY_CANCELLED,
      "This order is already cancelled."
    );
  }

  // Prevent cancellation of delivered orders.
  if (order.status === "DELIVERED" || order.deliveredAt) {
    return ineligible(
      ELIGIBILITY_CODES.NOT_DISPATCHABLE,
      "Delivered orders cannot be cancelled. Please use the return process."
    );
  }

  // 5. Prevent duplicate active cancellation requests.
  if (order.cancellationSummary?.hasActiveRequest) {
    return ineligible(
      ELIGIBILITY_CODES.ACTIVE_CANCELLATION_EXISTS,
      "An active cancellation request already exists for this order."
    );
  }

  const existingCancellation =
    await CancellationRequest.findOne({
      orderId: order._id,
      status: {
        $nin: ["REJECTED", "COMPLETED"],
      },
    })
      .select("_id status")
      .lean();

  if (existingCancellation) {
    return ineligible(
      ELIGIBILITY_CODES.ACTIVE_CANCELLATION_EXISTS,
      "An active cancellation request already exists for this order."
    );
  }

  // 6. Verify captured payment.
  if (order.paymentStatus !== "CAPTURED") {
    return ineligible(
      ELIGIBILITY_CODES.PAYMENT_NOT_CAPTURED,
      "Cancellation requires a confirmed captured payment to process a refund."
    );
  }

  // 7. Prevent cancellation after dispatch.
  if (order.dispatchedAt) {
    return ineligible(
      ELIGIBILITY_CODES.NOT_DISPATCHABLE,
      "This order has already been dispatched and cannot be cancelled. Please use the return process instead.",
      {
        eligibilitySnapshot: {
          dispatchedAtWasNull: false,
          dispatchedAtValue: order.dispatchedAt,
        },
      }
    );
  }

  // 8. Handle legacy dispatch statuses conservatively.
  // "PENDING", "PROCESSING", "PACKED" are explicitly pre-dispatch — cancellable.
  // Ambiguous statuses that imply the order may have already shipped need review.
  const ambiguousDispatchStatuses = new Set([
    "DISPATCHED",
    "DELIVERED",
    "IN_TRANSIT",
    "SHIPPED",
    "OUT_FOR_DELIVERY",
  ]);

  // Explicitly safe (pre-dispatch) statuses
  const priorToDispatchStatuses = new Set([
    "PENDING",
    "PROCESSING",
    "PACKED",
    "READY_TO_DISPATCH",
  ]);

  if (priorToDispatchStatuses.has(order.dispatchStatus)) {
    return eligible({
      order,
      eligibilitySnapshot: {
        dispatchedAtWasNull: true,
        dispatchedAtValue: null,
        orderStatus: order.status,
        capturedAt: new Date(),
      },
    });
  }

  if (
    ambiguousDispatchStatuses.has(order.dispatchStatus)
  ) {
    return manualReview(
      "Order dispatch status is ambiguous for this order. " +
        "Cancellation eligibility requires manual verification.",
      {
        eligibilitySnapshot: {
          dispatchedAtWasNull: true,
          dispatchStatus: order.dispatchStatus,
        },
      }
    );
  }

  return eligible({
    order,
    eligibilitySnapshot: {
      dispatchedAtWasNull: true,
      dispatchedAtValue: null,
      orderStatus: order.status,
      capturedAt: new Date(),
    },
  });
}