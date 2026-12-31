import { computeCheckoutBreakdown } from "@/lib/gstCalculator";

/**
 * Recompute the expected total paise from checkout record fields
 * and verify it matches what was stored and sent to Razorpay.
 *
 * Uses the same GST calculator as checkout creation to prevent
 * amount drift between creation and verification.
 */
export function checkoutAmountsMatch(checkout) {
  if (!Array.isArray(checkout.lineItems) || checkout.lineItems.length === 0) return false;

  const subtotalPaise = checkout.lineItems.reduce((sum, item) => {
    if (
      !Number.isFinite(item.unitPriceRupees) ||
      item.unitPriceRupees < 0 ||
      !Number.isFinite(item.lineTotalRupees) ||
      !Number.isSafeInteger(item.qty) ||
      item.qty < 1
    ) return Number.NaN;
    const lineTotalPaise = Math.round(item.unitPriceRupees * 100) * item.qty;
    if (Math.round(item.lineTotalRupees * 100) !== lineTotalPaise) return Number.NaN;
    return sum + lineTotalPaise;
  }, 0);

  if (!Number.isFinite(subtotalPaise)) return false;

  const storedSubtotalPaise = Math.round((checkout.subtotalRupees || 0) * 100);
  if (subtotalPaise !== storedSubtotalPaise) return false;

  const discountPaise  = Math.round((checkout.discountRupees || 0) * 100);
  const shippingPaise  = Math.round((checkout.shippingRupees || 0) * 100);

  // Recompute expected total using the same GST logic
  let expectedTotalPaise;
  try {
    const bd = computeCheckoutBreakdown({
      subtotalPaise,
      discountPaise,
      shippingPaise,
      buyerState: checkout.buyerState || null,
    });
    expectedTotalPaise = bd.totalPaise;
  } catch {
    return false;
  }

  return (
    Number.isFinite(checkout.subtotalRupees) &&
    Number.isFinite(checkout.discountRupees) &&
    Number.isFinite(checkout.shippingRupees || 0) &&
    Number.isFinite(checkout.totalRupees) &&
    checkout.discountRupees >= 0 &&
    checkout.discountRupees <= checkout.subtotalRupees &&
    (checkout.shippingRupees || 0) >= 0 &&
    Number.isSafeInteger(checkout.totalPaise) &&
    checkout.totalPaise === expectedTotalPaise
  );
}

export function paymentMatchesCheckout(checkout, gatewayOrder, payment) {
  return (
    checkoutAmountsMatch(checkout) &&
    gatewayOrder?.id === checkout.razorpayOrderId &&
    gatewayOrder.amount === checkout.totalPaise &&
    gatewayOrder.currency === checkout.currency &&
    payment?.order_id === checkout.razorpayOrderId &&
    payment.amount === checkout.totalPaise &&
    payment.currency === checkout.currency &&
    checkout.currency === "INR"
  );
}
