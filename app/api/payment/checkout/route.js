/**
 * POST /api/payment/checkout
 *
 * D2C checkout flow with GST-exclusive pricing (5% added on top).
 * Authenticates the customer, validates cart and coupon,
 * calculates server-side GST-inclusive totals and creates a Razorpay order.
 *
 * Client-supplied prices are NEVER used.
 * Existing rental payment routes remain unchanged.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import { validateAndPriceCart } from "@/lib/productPrices";
import { validateCouponServerSide } from "@/lib/couponValidation";
import { computeCheckoutBreakdown, validateDeliveryState, GST_CONFIG } from "@/lib/gstCalculator";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import Checkout from "@/models/Checkout";
import Razorpay from "razorpay";

export async function POST(request) {
  try {
    // 1. Authenticate
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Please log in to continue." },
        { status: 401 }
      );
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json(
        { error: "Session expired. Please log in again." },
        { status: 401 }
      );
    }

    // 2. Parse and validate request body
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const {
      items,
      couponCode,
      deliveryName,
      deliveryPhone,
      deliveryEmail,
      deliveryAddress,
      deliveryCity,
      deliveryState,
      deliveryPincode,
      isBuyNow = false,
    } = body;

    if (
      !deliveryName?.trim() ||
      !deliveryPhone?.trim() ||
      !deliveryEmail?.trim() ||
      !deliveryAddress?.trim()
    ) {
      return NextResponse.json(
        { error: "Complete delivery details are required." },
        { status: 400 }
      );
    }

    if (!/^[6-9]\d{9}$/.test(deliveryPhone.trim())) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    if (deliveryPincode && !/^[1-9]\d{5}$/.test(String(deliveryPincode).trim())) {
      return NextResponse.json(
        { error: "Enter a valid 6-digit Indian PIN code." },
        { status: 400 }
      );
    }

    // 3. Server-side product validation and pricing
    const cartResult = await validateAndPriceCart(items);
    if (!cartResult.ok) {
      return NextResponse.json(
        { error: cartResult.error },
        { status: 400 }
      );
    }

    const { lineItems, subtotalPaise } = cartResult;

    // 4. Database connection and user validation
    await dbConnect();
    const user = await User.findById(decoded.userId);
    if (!user) {
      return NextResponse.json(
        { error: "User account not found." },
        { status: 404 }
      );
    }

    // 5. Block unresolved previous payments
    const unresolvedCheckout = await Checkout.findOne({
      userId: user._id.toString(),
      $or: [
        { status: "AWAITING", abandonedAt: null },
        { status: { $in: ["PROCESSING", "RECONCILIATION_REQUIRED"] } },
      ],
    })
      .sort({ createdAt: -1 })
      .select("_id status razorpayOrderId abandonedAt")
      .lean();

    if (unresolvedCheckout) {
      if (unresolvedCheckout.abandonedAt) {
        return NextResponse.json(
          {
            error: "A previous payment requires manual review.",
            code: "PAYMENT_RECONCILIATION_REQUIRED",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error: "A previous payment needs to be recovered.",
          checkoutId: unresolvedCheckout._id.toString(),
          status: unresolvedCheckout.status,
          code: "PAYMENT_RECOVERY_REQUIRED",
        },
        { status: 409 }
      );
    }

    // 6. Coupon validation
    const subtotalRupees = subtotalPaise / 100;
    let discountRupees = 0;
    let discountPaise = 0;

    if (couponCode?.trim()) {
      const couponRes = await validateCouponServerSide(
        couponCode.trim(),
        subtotalRupees,
        user.accountType
      );
      if (!couponRes.valid) {
        return NextResponse.json(
          { error: couponRes.error || "Invalid coupon code." },
          { status: 400 }
        );
      }
      discountRupees = couponRes.discount;
      discountPaise = Math.round(discountRupees * 100);
    }

    // 7. Validate delivery state and compute GST-inclusive breakdown
    // deliveryState is REQUIRED — payment is blocked when missing to prevent
    // silent IGST fallback and ensure correct place-of-supply determination.
    const rawState = typeof deliveryState === "string" ? deliveryState.trim() : "";
    const stateValidation = validateDeliveryState(rawState);
    if (!stateValidation.valid) {
      return NextResponse.json(
        { error: stateValidation.error },
        { status: 400 }
      );
    }
    const buyerState = rawState;
    const shippingPaise = 0;

    const breakdown = computeCheckoutBreakdown({
      subtotalPaise,
      discountPaise,
      shippingPaise,
      buyerState,
    });

    // breakdown.totalPaise is the GST-inclusive amount sent to Razorpay
    const { totalPaise } = breakdown;

    if (totalPaise < 100) {
      return NextResponse.json(
        { error: "Order total is too low. Minimum order is ₹1." },
        { status: 400 }
      );
    }

    // 8. Persist checkout before creating Razorpay order
    const checkout = await Checkout.create({
      userId: user._id.toString(),

      lineItems: lineItems.map(
        ({ productId, productName, collection, sizeId, qty, unitPriceRupees, lineTotalRupees }) => ({
          productId, productName, collection, sizeId, qty, unitPriceRupees, lineTotalRupees,
        })
      ),

      couponCode:          couponCode?.trim().toUpperCase() || null,
      discountRupees:      breakdown.discountRupees,
      subtotalRupees:      breakdown.subtotalRupees,
      taxableAmountRupees: breakdown.taxableAmountRupees,
      gstRupees:           breakdown.gstRupees,
      cgstRupees:          breakdown.cgstRupees,
      sgstRupees:          breakdown.sgstRupees,
      igstRupees:          breakdown.igstRupees,
      gstRatePercent:      breakdown.gstRatePercent,
      taxType:             breakdown.taxType,
      buyerState:          buyerState || null,
      supplierGSTIN:       GST_CONFIG.gstin,
      supplierState:       GST_CONFIG.supplierState,
      placeOfSupply:       buyerState,
      shippingRupees:      0,
      totalRupees:         breakdown.totalRupees,
      totalPaise:          breakdown.totalPaise,
      currency:            "INR",

      deliveryName:    deliveryName.trim(),
      deliveryPhone:   deliveryPhone.trim(),
      deliveryEmail:   deliveryEmail.trim().toLowerCase(),
      deliveryAddress: deliveryAddress.trim(),
      deliveryCity:    deliveryCity ? String(deliveryCity).trim() : null,
      deliveryState:   buyerState || null,
      deliveryPincode: deliveryPincode ? String(deliveryPincode).trim() : null,

      isBuyNow: Boolean(isBuyNow),
      status: "PENDING",
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    // 9. Razorpay configuration
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      await Checkout.findByIdAndUpdate(checkout._id, { status: "FAILED" });
      return NextResponse.json(
        { error: "Payment gateway is not configured. Please contact support." },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({ key_id, key_secret });

    // 10. Create Razorpay order with GST-inclusive amount
    let rzpOrder;
    try {
      rzpOrder = await razorpay.orders.create({
        amount: totalPaise,  // GST-inclusive paise
        currency: "INR",
        receipt: `chk_${checkout._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
        notes: {
          checkoutId: checkout._id.toString(),
          userId: user._id.toString(),
          gstin: GST_CONFIG.gstin,
        },
      });
    } catch (rzpErr) {
      await Checkout.findByIdAndUpdate(checkout._id, { status: "FAILED" });
      console.error("[CHECKOUT] Razorpay order creation failed:", rzpErr?.error?.description || rzpErr.message);
      return NextResponse.json(
        { error: "Payment gateway order creation failed. Please try again." },
        { status: 502 }
      );
    }

    // 11. Verify Razorpay order matches stored checkout
    if (
      typeof rzpOrder.id !== "string" ||
      rzpOrder.amount !== totalPaise ||
      rzpOrder.currency !== "INR"
    ) {
      await Checkout.findByIdAndUpdate(checkout._id, {
        $set: { status: "RECONCILIATION_REQUIRED", razorpayOrderId: rzpOrder.id || null },
        $unset: { expiresAt: 1 },
      });
      return NextResponse.json(
        {
          error: "The payment gateway order does not match the server-calculated total. Contact support before retrying.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        },
        { status: 502 }
      );
    }

    // 12. Bind Razorpay order to checkout
    await Checkout.findByIdAndUpdate(checkout._id, {
      $set: { razorpayOrderId: rzpOrder.id, status: "AWAITING" },
      $unset: { expiresAt: 1 },
    });

    // 13. Return Razorpay checkout details with GST breakdown for UI
    return NextResponse.json({
      success: true,
      checkoutId: checkout._id.toString(),
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,       // GST-inclusive paise
      currency: rzpOrder.currency,
      keyId: key_id,

      user: {
        name: user.name,
        email: user.email,
        mobile: user.mobile || deliveryPhone.trim(),
      },

      // GST breakdown for the UI to display
      gstBreakdown: {
        subtotalRupees:      breakdown.subtotalRupees,
        discountRupees:      breakdown.discountRupees,
        taxableAmountRupees: breakdown.taxableAmountRupees,
        taxType:             breakdown.taxType,
        gstRatePercent:      breakdown.gstRatePercent,
        cgstRatePercent:     breakdown.cgstRatePercent,   // always 2.5 for CGST_SGST
        sgstRatePercent:     breakdown.sgstRatePercent,   // always 2.5 for CGST_SGST
        igstRatePercent:     breakdown.igstRatePercent,   // always 5 for IGST
        gstRupees:           breakdown.gstRupees,
        cgstRupees:          breakdown.cgstRupees,
        sgstRupees:          breakdown.sgstRupees,
        igstRupees:          breakdown.igstRupees,
        shippingRupees:      0,
        totalRupees:         breakdown.totalRupees,
        supplierGSTIN:       GST_CONFIG.gstin,
        placeOfSupply:       buyerState,
      },
    });

  } catch (error) {
    console.error("[CHECKOUT] Create-checkout error:", error);
    return NextResponse.json(
      { error: "An error occurred while preparing your order. Please try again." },
      { status: 500 }
    );
  }
}
