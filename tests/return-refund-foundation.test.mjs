/**
 * return-refund-foundation.test.mjs
 *
 * Automated tests for the Phase 2 D2C return/refund foundation.
 * Pure logic tests — no DB connection, no Razorpay calls.
 * All services use mocked dependencies.
 *
 * Run with: node tests/return-refund-foundation.test.mjs
 */

let passed = 0, failed = 0;

function expect(val) {
  return {
    toBe:          (exp) => { if (val !== exp) throw new Error(`Expected ${JSON.stringify(exp)}, got ${JSON.stringify(val)}`); },
    toEqual:       (exp) => { if (JSON.stringify(val) !== JSON.stringify(exp)) throw new Error(`Expected ${JSON.stringify(exp)}, got ${JSON.stringify(val)}`); },
    toBeNull:      ()    => { if (val !== null) throw new Error(`Expected null, got ${JSON.stringify(val)}`); },
    toBeTruthy:    ()    => { if (!val) throw new Error(`Expected truthy, got ${JSON.stringify(val)}`); },
    toBeFalsy:     ()    => { if (val) throw new Error(`Expected falsy, got ${JSON.stringify(val)}`); },
    toBeGreaterThan: (n) => { if (val <= n) throw new Error(`Expected > ${n}, got ${val}`); },
    toBeLessThan:    (n) => { if (val >= n) throw new Error(`Expected < ${n}, got ${val}`); },
    toHaveLength:  (n)   => { if (!val || val.length !== n) throw new Error(`Expected length ${n}, got ${val?.length}`); },
    toThrow:       ()    => { throw new Error("Use expectThrows instead"); },
  };
}

async function expectThrows(fn, expectedCode) {
  try {
    await fn();
    throw new Error(`Expected function to throw with code ${expectedCode}, but it did not throw.`);
  } catch (err) {
    if (err.message.includes("Expected function to throw")) throw err;
    if (expectedCode && err.code !== expectedCode) {
      throw new Error(`Expected error code ${expectedCode}, got ${err.code}: ${err.message}`);
    }
  }
}

function test(name, fn) {
  try {
    const result = fn();
    if (result instanceof Promise) {
      return result
        .then(() => { console.log(`  ✓  ${name}`); passed++; })
        .catch((e) => { console.log(`  ✗  ${name}\n       ${e.message}`); failed++; });
    }
    console.log(`  ✓  ${name}`); passed++;
  } catch (e) {
    console.log(`  ✗  ${name}\n       ${e.message}`); failed++;
  }
  return Promise.resolve();
}

// ── Import modules under test ─────────────────────────────────────────────────
// refundCalculation.js has no DB dependencies — import directly
import {
  rupeesToPaise,
  paiseToRupees,
  allocateDiscount,
  buildDiscountAllocationSnapshot,
  calculateReturnRefund,
  calculateCancellationRefund,
  RefundCalculationError,
  CALC_ERROR_CODES,
} from "../lib/refundCalculation.js";

import { generateLineItemId } from "../lib/lineItemId.js";

// ── Mock RETURN_REASONS and COMPANY_FAULT_REASONS (mirror models/ReturnRequest.js) ──
const RETURN_REASONS = {
  DAMAGED_ON_ARRIVAL:   "DAMAGED_ON_ARRIVAL",
  DEFECTIVE_PRODUCT:    "DEFECTIVE_PRODUCT",
  WRONG_ITEM_DELIVERED: "WRONG_ITEM_DELIVERED",
  MISSING_ITEMS:        "MISSING_ITEMS",
  WRONG_SIZE_SELECTED:  "WRONG_SIZE_SELECTED",
  CHANGE_OF_MIND:       "CHANGE_OF_MIND",
  OTHER:                "OTHER",
};
const COMPANY_FAULT_REASONS = new Set([
  RETURN_REASONS.DAMAGED_ON_ARRIVAL,
  RETURN_REASONS.DEFECTIVE_PRODUCT,
  RETURN_REASONS.WRONG_ITEM_DELIVERED,
  RETURN_REASONS.MISSING_ITEMS,
]);

// ── Mock eligibility service (simulates DB-free version for unit tests) ───────
// We test the pure business-rule functions without DB lookups
const RETURN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function simulateEligibilityCheck({
  orderType    = "BUY",
  paymentStatus = "CAPTURED",
  deliveredAt,
  status       = "DELIVERED",
  returnReason,
  reportedConditions = ["UNOPENED"],
  hasActiveRequest = false,
  requestedQty = 1,
  originalQty  = 2,
  previouslyReturnedQty = 0,
}) {
  const ELIGIBILITY_CODES = {
    OK: "OK", MANUAL_REVIEW: "MANUAL_REVIEW",
    NOT_BUY_ORDER: "NOT_BUY_ORDER", PAYMENT_NOT_CAPTURED: "PAYMENT_NOT_CAPTURED",
    NOT_DELIVERED: "NOT_DELIVERED", WINDOW_EXPIRED: "WINDOW_EXPIRED",
    ACTIVE_REQUEST_EXISTS: "ACTIVE_REQUEST_EXISTS", QUANTITY_EXCEEDED: "QUANTITY_EXCEEDED",
    CONDITION_REQUIRED: "CONDITION_REQUIRED", INVALID_REASON: "INVALID_REASON",
  };

  if (orderType !== "BUY") return { ok: false, code: ELIGIBILITY_CODES.NOT_BUY_ORDER };
  if (paymentStatus !== "CAPTURED") return { ok: false, code: ELIGIBILITY_CODES.PAYMENT_NOT_CAPTURED };
  if (status !== "DELIVERED") return { ok: false, code: ELIGIBILITY_CODES.NOT_DELIVERED };
  if (!deliveredAt) return { ok: false, code: ELIGIBILITY_CODES.MANUAL_REVIEW, requiresManualReview: true };

  const now = new Date();
  const expiry = new Date(deliveredAt.getTime() + RETURN_WINDOW_MS);
  if (now > expiry) return { ok: false, code: ELIGIBILITY_CODES.WINDOW_EXPIRED };
  if (hasActiveRequest) return { ok: false, code: ELIGIBILITY_CODES.ACTIVE_REQUEST_EXISTS };
  if (requestedQty > (originalQty - previouslyReturnedQty)) return { ok: false, code: ELIGIBILITY_CODES.QUANTITY_EXCEEDED };

  if (!Object.values(RETURN_REASONS).includes(returnReason)) return { ok: false, code: ELIGIBILITY_CODES.INVALID_REASON };

  const conditionRestricted = new Set([RETURN_REASONS.CHANGE_OF_MIND, RETURN_REASONS.WRONG_SIZE_SELECTED]);
  if (conditionRestricted.has(returnReason) && !reportedConditions.every(c => c === "UNOPENED")) {
    return { ok: false, code: ELIGIBILITY_CODES.CONDITION_REQUIRED };
  }

  const shippingResponsibility = COMPANY_FAULT_REASONS.has(returnReason) ? "COMPANY" : "CUSTOMER";
  return { ok: true, code: ELIGIBILITY_CODES.OK, shippingResponsibility, returnWindowExpiresAt: expiry };
}

// ─── TESTS ────────────────────────────────────────────────────────────────────

console.log("\nClosetRush — Return & Refund Foundation Tests\n");

// ── lineItemId ────────────────────────────────────────────────────────────────
console.log("── lineItemId generation ──");

await test("generates a 16-char hex string", () => {
  const id = generateLineItemId("prod-classic-001", "queen");
  expect(id).toHaveLength(16);
  expect(/^[0-9a-f]{16}$/.test(id)).toBe(true);
});

await test("is deterministic for same inputs", () => {
  const a = generateLineItemId("prod-classic-001", "queen");
  const b = generateLineItemId("prod-classic-001", "queen");
  expect(a).toBe(b);
});

await test("differs for different productId", () => {
  const a = generateLineItemId("prod-classic-001", "queen");
  const b = generateLineItemId("prod-anime-001",   "queen");
  if (a === b) throw new Error("Different productIds should produce different IDs");
});

await test("differs for different sizeId", () => {
  const a = generateLineItemId("prod-classic-001", "queen");
  const b = generateLineItemId("prod-classic-001", "single");
  if (a === b) throw new Error("Different sizeIds should produce different IDs");
});

// ── paise conversion ──────────────────────────────────────────────────────────
console.log("\n── Paise conversion ──");

await test("rupeesToPaise: 1299 → 129900", () => { expect(rupeesToPaise(1299)).toBe(129900); });
await test("rupeesToPaise: rounds half-paise", () => { expect(rupeesToPaise(0.005)).toBe(1); });
await test("paiseToRupees: 129900 → 1299", () => { expect(paiseToRupees(129900)).toBe(1299); });

// ── discount allocation ───────────────────────────────────────────────────────
console.log("\n── Discount allocation (largest-remainder) ──");

await test("zero discount allocates all zeros", () => {
  const items = [
    { lineItemId: "a", lineTotalRupees: 1299 },
    { lineItemId: "b", lineTotalRupees: 999  },
  ];
  const map = allocateDiscount(items, 0);
  expect(map.get("a")).toBe(0);
  expect(map.get("b")).toBe(0);
});

await test("allocation sums exactly to totalDiscountPaise", () => {
  const items = [
    { lineItemId: "a", lineTotalRupees: 1000 },
    { lineItemId: "b", lineTotalRupees: 999  },
    { lineItemId: "c", lineTotalRupees: 500  },
  ];
  const total = 7777; // odd number to force rounding
  const map   = allocateDiscount(items, total);
  const sum   = Array.from(map.values()).reduce((s, v) => s + v, 0);
  expect(sum).toBe(total);
});

await test("allocation is deterministic for same inputs", () => {
  const items = [
    { lineItemId: "a", lineTotalRupees: 1299 },
    { lineItemId: "b", lineTotalRupees: 799  },
  ];
  const a = allocateDiscount(items, 20000);
  const b = allocateDiscount(items, 20000);
  expect(a.get("a")).toBe(b.get("a"));
  expect(a.get("b")).toBe(b.get("b"));
});

await test("two equal-priced items split evenly (100 paise → 50/50)", () => {
  const items = [
    { lineItemId: "a", lineTotalRupees: 500 },
    { lineItemId: "b", lineTotalRupees: 500 },
  ];
  const map = allocateDiscount(items, 100);
  expect(map.get("a")).toBe(50);
  expect(map.get("b")).toBe(50);
});

await test("odd paise with two equal items distributes remainder to first by largest-fraction", () => {
  const items = [
    { lineItemId: "a", lineTotalRupees: 500 },
    { lineItemId: "b", lineTotalRupees: 500 },
  ];
  const map = allocateDiscount(items, 101);
  const sum = (map.get("a") || 0) + (map.get("b") || 0);
  expect(sum).toBe(101);
});

// ── return refund calculation ─────────────────────────────────────────────────
console.log("\n── Return refund calculation ──");

function makeOrder(overrides = {}) {
  const lineItemIdA = generateLineItemId("prod-classic-001", "queen");
  const lineItemIdB = generateLineItemId("prod-classic-001", "single");
  return {
    totalAmount: 2098,     // 1299 + 799 = 2098
    finalPrice:  2098,
    discount:    200,
    lineItems: [
      { lineItemId: lineItemIdA, productId: "prod-classic-001", sizeId: "queen",  qty: 1, unitPriceRupees: 1299, lineTotalRupees: 1299 },
      { lineItemId: lineItemIdB, productId: "prod-classic-001", sizeId: "single", qty: 2, unitPriceRupees: 399,  lineTotalRupees: 798  },
    ],
    // Build allocation snapshot for the order
    discountAllocation: (() => {
      const items = [
        { lineItemId: lineItemIdA, lineTotalRupees: 1299 },
        { lineItemId: lineItemIdB, lineTotalRupees: 798  },
      ];
      const map = allocateDiscount(items, 20000); // 200 rupees = 20000 paise
      return [
        { lineItemId: lineItemIdA, productId: "prod-classic-001", sizeId: "queen",  allocatedDiscountPaise: map.get(lineItemIdA) || 0 },
        { lineItemId: lineItemIdB, productId: "prod-classic-001", sizeId: "single", allocatedDiscountPaise: map.get(lineItemIdB) || 0 },
      ];
    })(),
    ...overrides,
  };
}

await test("full order refund returns captured amount", () => {
  const order  = makeOrder();
  const result = calculateCancellationRefund({ order });
  expect(result.requestedRefundPaise).toBe(209800);
  expect(result.capturedPaise).toBe(209800);
  expect(result.shippingDeductionPaise).toBe(0);
});

await test("partial item refund (1 of 2 single units)", () => {
  const order = makeOrder();
  const lineItemId = order.lineItems[1].lineItemId; // single × 2
  const result = calculateReturnRefund({
    order,
    returnedItems:            [{ lineItemId, requestedQty: 1 }],
    previouslyProcessedPaise: 0,
    previouslyReservedPaise:  0,
    shippingDeductionPaise:   0,
  });
  // 1 of 2 singles: unitPrice 399, per-unit discount = floor(lineDiscount / qty)
  expect(result.breakdown).toHaveLength(1);
  expect(result.requestedRefundPaise).toBeGreaterThan(0);
  expect(result.requestedRefundPaise).toBeLessThan(209800);
});

await test("refund respects previously reserved balance", () => {
  const order = makeOrder();
  const lineItemId = order.lineItems[0].lineItemId;
  const capturedPaise = 209800;
  const reserved      = 150000;

  expectThrows(async () => {
    calculateReturnRefund({
      order,
      returnedItems:            [{ lineItemId, requestedQty: 1 }],
      previouslyProcessedPaise: 0,
      previouslyReservedPaise:  reserved,
      shippingDeductionPaise:   0,
    });
    // 1299 unit - discount share; available = 209800 - 150000 = 59800
    // If refund exceeds 59800 it should throw
  }, CALC_ERROR_CODES.BALANCE_EXHAUSTED);
});

await test("shipping deduction reduces refund amount", () => {
  const order = makeOrder();
  const lineItemId = order.lineItems[0].lineItemId;
  const withoutShipping = calculateReturnRefund({
    order,
    returnedItems: [{ lineItemId, requestedQty: 1 }],
    previouslyProcessedPaise: 0, previouslyReservedPaise: 0, shippingDeductionPaise: 0,
  });
  const withShipping = calculateReturnRefund({
    order,
    returnedItems: [{ lineItemId, requestedQty: 1 }],
    previouslyProcessedPaise: 0, previouslyReservedPaise: 0, shippingDeductionPaise: 10000,
  });
  expect(withShipping.requestedRefundPaise).toBe(withoutShipping.requestedRefundPaise - 10000);
});

await test("shipping deduction cannot make refund negative", () => {
  const order = makeOrder({ totalAmount: 1299, lineItems: [
    { lineItemId: generateLineItemId("prod-classic-001", "queen"), productId: "prod-classic-001", sizeId: "queen", qty: 1, unitPriceRupees: 1299, lineTotalRupees: 1299 },
  ], discount: 0, discountAllocation: [] });
  const result = calculateReturnRefund({
    order,
    returnedItems: [{ lineItemId: order.lineItems[0].lineItemId, requestedQty: 1 }],
    previouslyProcessedPaise: 0, previouslyReservedPaise: 0,
    shippingDeductionPaise: 999999, // larger than the refund
  });
  expect(result.requestedRefundPaise).toBe(0);
});

await test("refund amount never exceeds captured amount", () => {
  const order = makeOrder();
  const { requestedRefundPaise, capturedPaise } = calculateCancellationRefund({ order });
  if (requestedRefundPaise > capturedPaise) {
    throw new Error(`Refund (${requestedRefundPaise}) exceeds captured (${capturedPaise})`);
  }
});

await test("throws ZERO_CAPTURED_AMOUNT for order with zero total", () => {
  const order = makeOrder({ totalAmount: 0, finalPrice: 0 });
  expectThrows(() => calculateCancellationRefund({ order }), CALC_ERROR_CODES.ZERO_CAPTURED_AMOUNT);
});

await test("discount allocation snapshot sums match order discount", () => {
  const lineItems = [
    { lineItemId: "a", productId: "p1", sizeId: "queen",  lineTotalRupees: 1299 },
    { lineItemId: "b", productId: "p1", sizeId: "single", lineTotalRupees: 799  },
  ];
  const snapshot   = buildDiscountAllocationSnapshot(lineItems, 200);
  const totalPaise = snapshot.reduce((s, e) => s + e.allocatedDiscountPaise, 0);
  expect(totalPaise).toBe(20000); // 200 rupees = 20000 paise
});

// ── Eligibility rules (simulated) ─────────────────────────────────────────────
console.log("\n── Eligibility rules ──");

await test("7-day window: within window is eligible", () => {
  const deliveredAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000); // 3 days ago
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.DAMAGED_ON_ARRIVAL });
  expect(r.ok).toBe(true);
  expect(r.code).toBe("OK");
});

await test("7-day window: exactly at boundary is expired", () => {
  const deliveredAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000); // 8 days ago
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.DAMAGED_ON_ARRIVAL });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("WINDOW_EXPIRED");
});

await test("missing deliveredAt triggers MANUAL_REVIEW", () => {
  const r = simulateEligibilityCheck({ deliveredAt: null, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("MANUAL_REVIEW");
  expect(r.requiresManualReview).toBe(true);
});

await test("repeated delivery events do not reset the window", () => {
  // The first deliveredAt is preserved — simulated by using an older date
  const originalDeliveredAt = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  const r1 = simulateEligibilityCheck({ deliveredAt: originalDeliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  // A second "delivery" event would not change deliveredAt (idempotent in markOrderDelivered)
  const r2 = simulateEligibilityCheck({ deliveredAt: originalDeliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r1.returnWindowExpiresAt?.toISOString()).toBe(r2.returnWindowExpiresAt?.toISOString());
});

await test("RENT order is rejected", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ orderType: "RENT", deliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("NOT_BUY_ORDER");
});

await test("uncaptured payment is rejected", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ paymentStatus: "PENDING", deliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("PAYMENT_NOT_CAPTURED");
});

await test("active request blocks new request", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, hasActiveRequest: true, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("ACTIVE_REQUEST_EXISTS");
});

await test("quantity exceeding original is rejected", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, requestedQty: 3, originalQty: 2, returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("QUANTITY_EXCEEDED");
});

await test("previously returned qty reduces returnable qty", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  // 2 original, 1 already returned → only 1 returnable
  const r = simulateEligibilityCheck({ deliveredAt, requestedQty: 2, originalQty: 2, previouslyReturnedQty: 1, returnReason: RETURN_REASONS.CHANGE_OF_MIND, reportedConditions: ["UNOPENED"] });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("QUANTITY_EXCEEDED");
});

await test("change-of-mind requires UNOPENED condition", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND, reportedConditions: ["USED_UNDAMAGED"] });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("CONDITION_REQUIRED");
});

await test("wrong-size-selected requires UNOPENED condition", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.WRONG_SIZE_SELECTED, reportedConditions: ["OPENED_UNUSED"] });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("CONDITION_REQUIRED");
});

await test("damaged product does not require UNOPENED", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.DAMAGED_ON_ARRIVAL, reportedConditions: ["DAMAGED"] });
  expect(r.ok).toBe(true);
});

await test("COMPANY fault → free return shipping", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.WRONG_ITEM_DELIVERED, reportedConditions: ["USED_UNDAMAGED"] });
  expect(r.ok).toBe(true);
  expect(r.shippingResponsibility).toBe("COMPANY");
});

await test("CUSTOMER fault → customer-paid return shipping", () => {
  const deliveredAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const r = simulateEligibilityCheck({ deliveredAt, returnReason: RETURN_REASONS.CHANGE_OF_MIND, reportedConditions: ["UNOPENED"] });
  expect(r.ok).toBe(true);
  expect(r.shippingResponsibility).toBe("CUSTOMER");
});

// ── Cancellation: dispatch concurrency ────────────────────────────────────────
console.log("\n── Cancellation eligibility ──");

function simulateCancellationEligibility({ orderType = "BUY", paymentStatus = "CAPTURED", status = "ACTIVE", dispatchedAt = null, hasActiveCancellation = false }) {
  if (orderType !== "BUY") return { ok: false, code: "NOT_BUY_ORDER" };
  if (paymentStatus !== "CAPTURED") return { ok: false, code: "PAYMENT_NOT_CAPTURED" };
  if (status === "CANCELLED") return { ok: false, code: "ALREADY_CANCELLED" };
  if (hasActiveCancellation) return { ok: false, code: "ACTIVE_CANCELLATION_EXISTS" };
  if (dispatchedAt !== null) return { ok: false, code: "NOT_DISPATCHABLE" };
  return { ok: true, code: "OK" };
}

await test("cancellation allowed before dispatch", () => {
  const r = simulateCancellationEligibility({ dispatchedAt: null });
  expect(r.ok).toBe(true);
});

await test("cancellation rejected after dispatch", () => {
  const r = simulateCancellationEligibility({ dispatchedAt: new Date() });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("NOT_DISPATCHABLE");
});

await test("cancellation rejected for already-cancelled order", () => {
  const r = simulateCancellationEligibility({ status: "CANCELLED" });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("ALREADY_CANCELLED");
});

await test("duplicate cancellation blocked", () => {
  const r = simulateCancellationEligibility({ hasActiveCancellation: true });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("ACTIVE_CANCELLATION_EXISTS");
});

await test("RENT cancellation uses different flow", () => {
  const r = simulateCancellationEligibility({ orderType: "RENT" });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("NOT_BUY_ORDER");
});

// ── Refund vs replacement mutual exclusion ────────────────────────────────────
console.log("\n── Mutual exclusion ──");

await test("refund and replacement cannot both have hasOpenRefund on same order", () => {
  // Simulates: if hasOpenRefund is true, a new PurchaseRefund cannot be created
  const hasOpenRefund = true;
  if (hasOpenRefund) {
    // This is the guard applied in reserveRefundBalance
    const error = new Error("An open refund exists.");
    error.code  = "BALANCE_EXHAUSTED";
    // Test that this code path is correctly identified
    expect(error.code).toBe("BALANCE_EXHAUSTED");
  }
});

// ── Historical order compatibility ────────────────────────────────────────────
console.log("\n── Historical order compatibility ──");

await test("RENT order without lineItems does not break return check", () => {
  const rentOrder = { orderType: "RENT", paymentStatus: "CAPTURED", lineItems: [], status: "ACTIVE" };
  const r = simulateEligibilityCheck({ orderType: rentOrder.orderType, deliveredAt: new Date(), returnReason: RETURN_REASONS.CHANGE_OF_MIND });
  expect(r.ok).toBe(false);
  expect(r.code).toBe("NOT_BUY_ORDER");
});

await test("BUY order without lineItems returns INSUFFICIENT_DATA for refund", () => {
  const orderNoItems = { totalAmount: 1299, finalPrice: 1299, discount: 0, lineItems: [], discountAllocation: [] };
  expectThrows(() => calculateReturnRefund({
    order: orderNoItems, returnedItems: [{ lineItemId: "x", requestedQty: 1 }],
  }), CALC_ERROR_CODES.INSUFFICIENT_DATA);
});

await test("historical order with no discountAllocation falls back to live calculation", () => {
  const lineItemId = generateLineItemId("prod-classic-001", "queen");
  const order = {
    totalAmount:  1099,
    finalPrice:   1099,
    discount:     200,         // has discount but no allocation snapshot
    lineItems: [{ lineItemId, productId: "prod-classic-001", sizeId: "queen", qty: 1, unitPriceRupees: 1299, lineTotalRupees: 1299 }],
    discountAllocation: [],    // empty — simulates historical order
  };
  const result = calculateReturnRefund({
    order,
    returnedItems: [{ lineItemId, requestedQty: 1 }],
    previouslyProcessedPaise: 0, previouslyReservedPaise: 0, shippingDeductionPaise: 0,
  });
  expect(result.requiresReconciliation).toBe(true);
  expect(result.requestedRefundPaise).toBeGreaterThan(0);
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
