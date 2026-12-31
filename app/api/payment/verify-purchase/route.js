import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import mongoose from "mongoose";
import crypto from "crypto";
import Razorpay from "razorpay";
import dbConnect from "@/lib/db";
import Checkout from "@/models/Checkout";
import Order from "@/models/Order";
import { finalizePurchaseCheckout } from "@/lib/finalizePurchaseCheckout";
import { paymentMatchesCheckout } from "@/lib/purchasePaymentValidation";
import { processOrderNotificationsForOrder } from "@/lib/orderNotifications";

function signatureMatches(orderId, paymentId, signature, secret) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

async function markForReconciliation(checkout, paymentId) {
  await Checkout.updateOne(
    { _id: checkout._id, status: { $in: ["AWAITING", "RECONCILIATION_REQUIRED"] } },
    {
      $set: {
        status: "RECONCILIATION_REQUIRED",
        razorpayPaymentId: paymentId,
        processingAt: null,
      },
      $unset: { expiresAt: 1 },
    }
  );
}

export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature, checkoutId } = body;
    if (
      typeof orderId !== "string" || !orderId ||
      typeof paymentId !== "string" || !paymentId ||
      typeof checkoutId !== "string" || !mongoose.isValidObjectId(checkoutId)
    ) {
      return NextResponse.json({ error: "Missing verification parameters." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment gateway configuration is missing." }, { status: 500 });
    }

    await dbConnect();
    const checkout = await Checkout.findOne({
      _id: checkoutId,
      userId: decoded.userId.toString(),
    });
    if (!checkout) {
      return NextResponse.json({ error: "Checkout session not found." }, { status: 404 });
    }
    if (checkout.razorpayOrderId !== orderId) {
      return NextResponse.json({ error: "Razorpay order ID does not match checkout record." }, { status: 400 });
    }
    if (!signatureMatches(checkout.razorpayOrderId, paymentId, signature, keySecret)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    if (checkout.razorpayPaymentId && checkout.razorpayPaymentId !== paymentId) {
      return NextResponse.json({ error: "A different payment is already associated with this checkout." }, { status: 409 });
    }
    if (checkout.status === "PAID") {
      const order = await Order.findOne({
        checkoutId: checkout._id.toString(),
        razorpayPaymentId: paymentId,
        userId: decoded.userId.toString(),
        orderType: "BUY",
      }).lean();
      if (order) {
        try {
          await processOrderNotificationsForOrder(order._id.toString());
        } catch (error) {
          console.error(
            "[VERIFY-PURCHASE] Notification processing deferred:",
            error?.code || error?.name || "UnknownError"
          );
        }
        return NextResponse.json({
          success: true,
          duplicate: true,
          orderId: order.bundleOrderId,
          invoice: order.invoiceNumber,
          totalRupees: order.totalAmount ?? order.finalPrice,
          lineItems: (order.lineItems || []).map((item) => ({
            productName: item.productName,
            sizeId: item.sizeId,
            qty: item.qty,
            lineTotal: item.lineTotalRupees,
          })),
          deliveryAddress: order.deliveryAddress,
          userName: order.userName,
        });
      }
      return NextResponse.json({
        error: "Payment is recorded but its order needs reconciliation. Retry recovery shortly.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 409 });
    }
    if (!["AWAITING", "PROCESSING", "RECONCILIATION_REQUIRED"].includes(checkout.status)) {
      return NextResponse.json({ error: "Checkout is not in a payable or recoverable state." }, { status: 409 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    let gatewayOrder;
    let payment;
    try {
      [gatewayOrder, payment] = await Promise.all([
        razorpay.orders.fetch(checkout.razorpayOrderId),
        razorpay.payments.fetch(paymentId),
      ]);
    } catch (error) {
      await markForReconciliation(checkout, paymentId);
      console.error("[VERIFY-PURCHASE] Razorpay fetch failed:", error?.error?.description || error.message);
      return NextResponse.json({
        error: "Payment status could not be confirmed. Recover this checkout before trying another payment.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 502 });
    }

    if (!paymentMatchesCheckout(checkout, gatewayOrder, payment)) {
      await markForReconciliation(checkout, paymentId);
      return NextResponse.json({
        error: "Payment amount, order, or currency does not match the stored checkout. The payment requires review.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 400 });
    }

    if (payment.status !== "captured") {
      await markForReconciliation(checkout, paymentId);
      return NextResponse.json({
        error: `Payment is not captured yet (status: ${payment.status || "unknown"}). Recovery will check it again; do not start another payment.`,
        code: "PAYMENT_NOT_CAPTURED",
      }, { status: 402 });
    }

    const result = await finalizePurchaseCheckout({
      checkoutId: checkout._id.toString(),
      paymentId,
      paymentMethod: payment.method,
      referralCode: cookieStore.get("closerush_ref_code")?.value,
    });
    if (result.inProgress) {
      return NextResponse.json({
        error: "Order finalization is in progress. Retry recovery shortly.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      }, { status: 409 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("[VERIFY-PURCHASE] Verification error:", error);
    return NextResponse.json({
      error: "Payment verification could not be completed. Recover this checkout before trying another payment.",
      code: "PAYMENT_RECONCILIATION_REQUIRED",
    }, { status: 500 });
  }
}
