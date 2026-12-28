/**
 * POST /api/user/coupon-preview
 *
 * Server-side coupon validation preview for authenticated customers.
 * Returns the discount amount without consuming usage count.
 *
 * Security:
 *   - Requires authentication
 *   - Validates coupon against server-authoritative subtotal
 *   - Never trusts client-supplied price
 *   - Does NOT increment usedCount (preview only)
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import { validateCouponServerSide } from "@/lib/couponValidation";
import { getProductPrices } from "@/lib/productPrices";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import { rateLimit, getClientIp } from "@/lib/rateLimiter";

export async function POST(request) {
  try {
    // 1. Authenticate
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Please log in to apply a coupon." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 });
    }

    // 2. Rate limit
    const ip = getClientIp(request);
    const rl = rateLimit(ip, "coupon_preview", { limit: 30, windowSecs: 60 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many coupon attempts. Please wait a moment." },
        { status: 429 }
      );
    }

    // 3. Parse body
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const { couponCode, items } = body;

    if (!couponCode?.trim()) {
      return NextResponse.json({ error: "Coupon code is required." }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
    }

    // 4. Server-side cart pricing (do not trust client subtotal)
    const { validateAndPriceCart } = await import("@/lib/productPrices");
    const cartResult = validateAndPriceCart(items);

    if (!cartResult.ok) {
      return NextResponse.json({ error: cartResult.error }, { status: 400 });
    }

    const subtotalRupees = cartResult.subtotalPaise / 100;

    // 5. Load user for account type check
    await dbConnect();
    const user = await User.findById(decoded.userId).select("accountType status").lean();

    if (!user) {
      return NextResponse.json({ error: "User account not found." }, { status: 404 });
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Your account is not active." }, { status: 403 });
    }

    // 6. Validate coupon (preview — does NOT consume usage)
    const result = await validateCouponServerSide(
      couponCode.trim(),
      subtotalRupees,
      user.accountType
    );

    if (!result.valid) {
      return NextResponse.json(
        {
          valid: false,
          error: result.error || "Invalid coupon code.",
        },
        { status: 200 } // 200 so client can read the error message
      );
    }

    const totalAfterDiscount = Math.max(1, subtotalRupees - result.discount);

    return NextResponse.json({
      valid: true,
      couponCode: couponCode.trim().toUpperCase(),
      discountRupees: result.discount,
      subtotalRupees,
      totalAfterDiscount,
      discountType: result.coupon.discountType,
      discountValue: result.coupon.discountValue,
      message: `Coupon applied — ₹${result.discount.toLocaleString("en-IN")} off`,
    });

  } catch (error) {
    console.error("[POST /api/user/coupon-preview]", error);
    return NextResponse.json({ error: "Unable to validate coupon." }, { status: 500 });
  }
}
