/**
 * refundCalculation.js — Server-side D2C refund amount calculation.
 *
 * All amounts use integer paise (1 rupee = 100 paise).
 * Never pass rupee floats through these functions.
 *
 * Key principles:
 *  · All refund amounts are computed from the Order's immutable purchase snapshot
 *    (lineItems, discountAllocation, totalAmount). Never from current product prices.
 *  · Coupon discount is allocated proportionally across line items using
 *    "largest-remainder" method so the total allocation exactly matches
 *    the original discount — no rounding drift.
 *  · Cumulative refunds for one order can never exceed the original capturedAmountPaise.
 *  · Reserved amounts count against the refundable balance (they may be in-flight).
 *  · Historical orders with insufficient financial data return a MANUAL_RECONCILIATION error.
 *  · Shipping deductions are only applied for CUSTOMER-responsibility returns,
 *    up to a maximum that leaves the refund ≥ 0.
 */

import { ACTIVE_REFUND_STATUSES } from "./returnConstants.js";

// ── Paise conversion helpers ─────────────────────────────────────────────────
export function rupeesToPaise(rupees) {
  if (!Number.isFinite(rupees)) throw new TypeError(`Expected finite number, got ${rupees}`);
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise) {
  if (!Number.isInteger(paise)) throw new TypeError(`Expected integer paise, got ${paise}`);
  return paise / 100;
}

// ── Errors ───────────────────────────────────────────────────────────────────
export class RefundCalculationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "RefundCalculationError";
    this.code = code;
  }
}

export const CALC_ERROR_CODES = Object.freeze({
  INSUFFICIENT_DATA:         "INSUFFICIENT_DATA",
  ZERO_CAPTURED_AMOUNT:      "ZERO_CAPTURED_AMOUNT",
  BALANCE_EXHAUSTED:         "BALANCE_EXHAUSTED",
  INVALID_ITEMS:             "INVALID_ITEMS",
  EXCEEDS_CAPTURED:          "EXCEEDS_CAPTURED",
});

// ── Discount allocation (largest-remainder method) ───────────────────────────
/**
 * Allocates a total discount amount in paise across line items proportionally
 * to their line totals, using the largest-remainder method to prevent drift.
 *
 * Returns Map<lineItemId, allocatedDiscountPaise>
 *
 * @param {Array}  lineItems       — Order.lineItems (must have lineItemId, lineTotalRupees, qty)
 * @param {number} totalDiscountPaise — integer paise
 */
export function allocateDiscount(lineItems, totalDiscountPaise) {
  if (!Number.isInteger(totalDiscountPaise)) {
    throw new TypeError("totalDiscountPaise must be an integer.");
  }
  if (totalDiscountPaise === 0) {
    return new Map(lineItems.map((li) => [li.lineItemId, 0]));
  }
  if (totalDiscountPaise < 0) {
    throw new RefundCalculationError(CALC_ERROR_CODES.INVALID_ITEMS, "Discount cannot be negative.");
  }

  const subtotalPaise = lineItems.reduce(
    (sum, li) => sum + rupeesToPaise(li.lineTotalRupees),
    0
  );
  if (subtotalPaise <= 0) {
    throw new RefundCalculationError(CALC_ERROR_CODES.INVALID_ITEMS, "Line item subtotal is zero.");
  }

  // Phase 1: floor allocation
  const items = lineItems.map((li) => {
    const linePaise = rupeesToPaise(li.lineTotalRupees);
    const exact     = (linePaise / subtotalPaise) * totalDiscountPaise;
    const floor     = Math.floor(exact);
    return { lineItemId: li.lineItemId, floor, remainder: exact - floor };
  });

  const floorSum  = items.reduce((s, i) => s + i.floor, 0);
  let   remaining = totalDiscountPaise - floorSum;

  // Phase 2: distribute remainder to items with largest fractional parts
  items.sort((a, b) => b.remainder - a.remainder);
  const result = new Map();
  for (const item of items) {
    const extra = remaining > 0 ? 1 : 0;
    result.set(item.lineItemId, item.floor + extra);
    remaining -= extra;
  }

  // Invariant: sum must equal totalDiscountPaise
  const allocated = Array.from(result.values()).reduce((s, v) => s + v, 0);
  if (allocated !== totalDiscountPaise) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.INVALID_ITEMS,
      `Discount allocation error: allocated ${allocated} but expected ${totalDiscountPaise}.`
    );
  }

  return result;
}

// ── Build discount allocation snapshot (called at order creation) ─────────────
/**
 * Builds the discountAllocation array for Order.discountAllocation.
 * Called once during finalizePurchaseCheckout and stored immutably.
 *
 * @param {Array}  lineItems       — from checkout (must have lineItemId set)
 * @param {number} discountRupees  — order.discount (total coupon discount)
 * @returns {Array}  discountAllocation entries
 */
export function buildDiscountAllocationSnapshot(lineItems, discountRupees) {
  const totalDiscountPaise = rupeesToPaise(discountRupees || 0);
  const allocation = allocateDiscount(lineItems, totalDiscountPaise);

  return lineItems.map((li) => ({
    lineItemId:              li.lineItemId,
    productId:               li.productId,
    sizeId:                  li.sizeId,
    allocatedDiscountPaise:  allocation.get(li.lineItemId) || 0,
    allocatedDiscountRupees: paiseToRupees(allocation.get(li.lineItemId) || 0),
  }));
}

// ── Load refundable balance from DB ──────────────────────────────────────────
/**
 * Calculates the remaining refundable balance for an order by summing
 * all non-failed, non-rejected PurchaseRefund records.
 *
 * Returns:
 *   capturedPaise:   total captured
 *   processedPaise:  total already refunded (PROCESSED only)
 *   reservedPaise:   total reserved but not yet PROCESSED
 *   availablePaise:  capturedPaise - processedPaise - reservedPaise
 *
 * Must be called inside a MongoDB session for atomic reservation.
 */
export async function loadRefundableBalance(orderId, PurchaseRefundModel, session) {
  const activeRefunds = await PurchaseRefundModel.find(
    {
      orderId,
      status: { $in: Array.from(ACTIVE_REFUND_STATUSES) },
    },
    "status approvedAmountPaise reservedAmountPaise actualRefundedPaise",
    session ? { session } : {}
  ).lean();

  const processedPaise = activeRefunds
    .filter((r) => r.status === "PROCESSED")
    .reduce((s, r) => s + (r.actualRefundedPaise || 0), 0);

  const reservedPaise = activeRefunds
    .filter((r) => r.status !== "PROCESSED")
    .reduce((s, r) => s + (r.reservedAmountPaise || 0), 0);

  return { processedPaise, reservedPaise };
}

// ── Calculate refund for returned items ──────────────────────────────────────
/**
 * Calculates the refund amount for a set of returned items.
 *
 * Uses immutable purchase snapshot from the Order, never current prices.
 * For historical orders with no discountAllocation, falls back to proportional
 * calculation from the order-level discount — but marks the result for review.
 *
 * @param {object} params
 *   order                — Mongoose Order document (lean)
 *   returnedItems        — [{ lineItemId, requestedQty }]
 *   previouslyProcessedPaise  — sum of PROCESSED refunds
 *   previouslyReservedPaise   — sum of RESERVED refunds (in-flight)
 *   shippingDeductionPaise    — deduction for CUSTOMER-paid returns (integer paise, ≥ 0)
 *
 * @returns {object}
 *   refundAmountPaise:    integer paise to refund
 *   breakdown:            [{lineItemId, qty, unitRefundPaise, discountDeductionPaise, lineRefundPaise}]
 *   shippingDeductionPaise
 *   requiresReconciliation: boolean — set for orders with insufficient data
 */
export function calculateReturnRefund({
  order,
  returnedItems,
  previouslyProcessedPaise = 0,
  previouslyReservedPaise  = 0,
  shippingDeductionPaise   = 0,
}) {
  // ── Validate captured amount ─────────────────────────────────────────
  const capturedPaise = rupeesToPaise(order.totalAmount ?? order.finalPrice ?? 0);
  if (!Number.isInteger(capturedPaise) || capturedPaise <= 0) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.ZERO_CAPTURED_AMOUNT,
      "Cannot calculate refund: captured payment amount is zero or invalid."
    );
  }

  // ── Build lineItem lookup ────────────────────────────────────────────
  const lineItemMap = new Map();
  for (const li of (order.lineItems || [])) {
    if (li.lineItemId) lineItemMap.set(li.lineItemId, li);
  }
  if (lineItemMap.size === 0) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.INSUFFICIENT_DATA,
      "Order has no line item data. Manual refund calculation required."
    );
  }

  // ── Build discount allocation lookup ────────────────────────────────
  // Prefer the stored immutable snapshot; fall back to live calculation.
  let discountMap = new Map();
  let requiresReconciliation = false;

  if (Array.isArray(order.discountAllocation) && order.discountAllocation.length > 0) {
    for (const da of order.discountAllocation) {
      discountMap.set(da.lineItemId, da.allocatedDiscountPaise || 0);
    }
  } else if ((order.discount || 0) > 0) {
    // No stored allocation — compute on the fly (may differ slightly from original)
    requiresReconciliation = true;
    const totalDiscountPaise = rupeesToPaise(order.discount || 0);
    const lineItemsForAlloc = Array.from(lineItemMap.values());
    discountMap = allocateDiscount(lineItemsForAlloc, totalDiscountPaise);
  }

  // ── Calculate per-item refund ────────────────────────────────────────
  const breakdown = [];
  let totalReturnedValuePaise = 0;

  for (const { lineItemId, requestedQty } of returnedItems) {
    const orderItem = lineItemMap.get(lineItemId);
    if (!orderItem) {
      throw new RefundCalculationError(
        CALC_ERROR_CODES.INVALID_ITEMS,
        `Line item not found: ${lineItemId}`
      );
    }
    if (!Number.isInteger(requestedQty) || requestedQty <= 0) {
      throw new RefundCalculationError(
        CALC_ERROR_CODES.INVALID_ITEMS,
        `Invalid quantity for ${lineItemId}: ${requestedQty}`
      );
    }
    if (requestedQty > orderItem.qty) {
      throw new RefundCalculationError(
        CALC_ERROR_CODES.INVALID_ITEMS,
        `Requested qty (${requestedQty}) exceeds original qty (${orderItem.qty}) for ${lineItemId}`
      );
    }

    const unitPricePaise     = rupeesToPaise(orderItem.unitPriceRupees);
    // Total discount for this line item (all units), divided proportionally per unit
    const totalLineDiscountPaise = discountMap.get(lineItemId) || 0;
    const perUnitDiscountPaise   = Math.floor(totalLineDiscountPaise / orderItem.qty);
    // Assign remaining paise from rounding to the first unit
    // (deterministic: same calculation every time for same inputs)
    const remainderDiscountPaise = totalLineDiscountPaise - perUnitDiscountPaise * orderItem.qty;

    // Net refund per unit = unit price - per-unit discount
    const netPerUnitPaise = unitPricePaise - perUnitDiscountPaise;

    // For the returned units, give back the remainder discount from the first unit if qty allows
    // This ensures refunding all units of a line item returns exactly the full line discount
    const thisLineDiscountPaise = perUnitDiscountPaise * requestedQty +
      (requestedQty > 0 && requestedQty === orderItem.qty ? remainderDiscountPaise : 0);

    const lineRefundPaise = unitPricePaise * requestedQty - thisLineDiscountPaise;

    breakdown.push({
      lineItemId,
      qty:                   requestedQty,
      unitPricePaise,
      perUnitDiscountPaise,
      lineDiscountDeductionPaise: thisLineDiscountPaise,
      lineRefundPaise,
    });

    totalReturnedValuePaise += lineRefundPaise;
  }

  // ── Apply shipping deduction (CUSTOMER responsibility only) ────────
  if (!Number.isInteger(shippingDeductionPaise) || shippingDeductionPaise < 0) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.INVALID_ITEMS, "shippingDeductionPaise must be a non-negative integer."
    );
  }
  const afterShippingPaise = Math.max(0, totalReturnedValuePaise - shippingDeductionPaise);

  // ── Validate against available balance ──────────────────────────────
  const availablePaise = capturedPaise - previouslyProcessedPaise - previouslyReservedPaise;

  if (afterShippingPaise > availablePaise) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.BALANCE_EXHAUSTED,
      `Refund amount (${afterShippingPaise} paise) exceeds available refundable balance (${availablePaise} paise).`
    );
  }
  if (afterShippingPaise > capturedPaise) {
    // Extra guard — should be impossible given above, but kept for safety
    throw new RefundCalculationError(
      CALC_ERROR_CODES.EXCEEDS_CAPTURED,
      "Refund amount exceeds the original captured payment."
    );
  }

  return {
    capturedPaise,
    requestedRefundPaise:    afterShippingPaise,
    grossReturnValuePaise:   totalReturnedValuePaise,
    shippingDeductionPaise,
    previouslyProcessedPaise,
    previouslyReservedPaise,
    availablePaise,
    breakdown,
    requiresReconciliation,
  };
}

// ── Calculate refund for full cancellation ────────────────────────────────────
/**
 * Calculates the refund for a full order cancellation.
 * Returns the full captured amount minus any previously processed refunds.
 *
 * @param {object} order  — lean Order document
 * @param {number} previouslyProcessedPaise
 * @param {number} previouslyReservedPaise
 */
export function calculateCancellationRefund({
  order,
  previouslyProcessedPaise = 0,
  previouslyReservedPaise  = 0,
}) {
  const capturedPaise = rupeesToPaise(order.totalAmount ?? order.finalPrice ?? 0);
  if (!Number.isInteger(capturedPaise) || capturedPaise <= 0) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.ZERO_CAPTURED_AMOUNT,
      "Cannot calculate refund: captured payment amount is zero or invalid."
    );
  }

  const availablePaise = capturedPaise - previouslyProcessedPaise - previouslyReservedPaise;
  if (availablePaise <= 0) {
    throw new RefundCalculationError(
      CALC_ERROR_CODES.BALANCE_EXHAUSTED,
      "No refundable balance remaining for this order."
    );
  }

  return {
    capturedPaise,
    requestedRefundPaise:  availablePaise,
    previouslyProcessedPaise,
    previouslyReservedPaise,
    availablePaise,
    shippingDeductionPaise: 0,
    requiresReconciliation: false,
  };
}
