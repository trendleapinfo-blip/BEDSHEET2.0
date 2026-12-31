import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import dbConnect from "@/lib/db";
import Checkout from "@/models/Checkout";
import Order from "@/models/Order";
import { finalizePurchaseCheckout } from "@/lib/finalizePurchaseCheckout";
import { paymentMatchesCheckout } from "@/lib/purchasePaymentValidation";
import { processOrderNotificationsForOrder } from "@/lib/orderNotifications";

async function returnExistingOrder(checkout, userId) {
  const order = await Order.findOne({
    checkoutId: checkout._id.toString(),
    userId: userId.toString(),
    orderType: "BUY",
  }).lean();

  if (!order) return null;

  await Checkout.updateOne(
    {
      _id: checkout._id,
      userId: userId.toString(),
    },
    {
      $set: {
        status: "PAID",
        processingAt: null,
      },
      $unset: {
        expiresAt: 1,
      },
    }
  );

  try {
    await processOrderNotificationsForOrder(order._id.toString());
  } catch (error) {
    console.error(
      "[PAYMENT-RECOVERY] Notification processing deferred:",
      error?.code || error?.name || "UnknownError"
    );
  }

  return {
    success: true,
    recovered: true,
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
  };
}

export async function POST(request) {
  try {
    const token = (await cookies()).get("token")?.value;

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

    let checkoutId;

    if (request.headers.get("content-length") !== "0") {
      try {
        const body = await request.json();
        checkoutId = body.checkoutId;

        if (
          checkoutId &&
          (
            typeof checkoutId !== "string" ||
            !mongoose.isValidObjectId(checkoutId)
          )
        ) {
          return NextResponse.json(
            { error: "Invalid checkout identifier." },
            { status: 400 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid request body." },
          { status: 400 }
        );
      }
    }

    await dbConnect();

    const filter = {
      userId: decoded.userId.toString(),
    };

    if (checkoutId) {
      filter._id = checkoutId;
      filter.status = {
        $in: [
          "AWAITING",
          "PROCESSING",
          "RECONCILIATION_REQUIRED",
          "PAID",
        ],
      };
    } else {
      filter.$or = [
        {
          status: "AWAITING",
          abandonedAt: null,
        },
        {
          status: {
            $in: [
              "PROCESSING",
              "RECONCILIATION_REQUIRED",
            ],
          },
        },
      ];
    }

    const checkout = await Checkout.findOne(filter).sort({
      createdAt: -1,
    });

    if (!checkout) {
      return NextResponse.json({
        success: true,
        recovered: false,
        pending: false,
      });
    }

    if (checkout.abandonedAt && !checkoutId) {
      return NextResponse.json(
        {
          error:
            "A previous payment requires review. Please contact support before paying again.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          pending: true,
        },
        { status: 409 }
      );
    }

    const existing = await returnExistingOrder(
      checkout,
      decoded.userId
    );

    if (existing) {
      return NextResponse.json(existing);
    }

    if (checkout.status === "PAID") {
      return NextResponse.json(
        {
          error:
            "Checkout is marked paid but its order is missing. Manual reconciliation is required.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        },
        { status: 409 }
      );
    }

    if (!checkout.razorpayOrderId) {
      return NextResponse.json(
        {
          error:
            "The payment order is not available yet. Retry recovery shortly.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        },
        { status: 409 }
      );
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Payment gateway configuration is missing." },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    let gatewayOrder;
    let paymentResult;

    try {
      [gatewayOrder, paymentResult] = await Promise.all([
        razorpay.orders.fetch(checkout.razorpayOrderId),
        razorpay.orders.fetchPayments(checkout.razorpayOrderId),
      ]);
    } catch (error) {
      console.error(
        "[PAYMENT-RECOVERY] Razorpay fetch failed:",
        error?.error?.description || error.message
      );

      return NextResponse.json(
        {
          error:
            "Payment status is temporarily unavailable. Do not start another checkout; retry recovery.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
          pending: true,
        },
        { status: 502 }
      );
    }

    const payments = Array.isArray(paymentResult?.items)
      ? paymentResult.items
      : [];

    const capturedPayments = payments.filter(
      (payment) => payment.status === "captured"
    );

    if (capturedPayments.length > 1) {
      return NextResponse.json(
        {
          error:
            "Multiple captured payments were found for this checkout. Manual reconciliation is required.",
          code: "PAYMENT_RECONCILIATION_REQUIRED",
        },
        { status: 409 }
      );
    }

    const capturedPayment = capturedPayments[0];

    if (capturedPayment) {
      if (
        !paymentMatchesCheckout(
          checkout,
          gatewayOrder,
          capturedPayment
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Captured payment does not match its stored checkout. Manual reconciliation is required.",
            code: "PAYMENT_RECONCILIATION_REQUIRED",
          },
          { status: 409 }
        );
      }

      const result = await finalizePurchaseCheckout({
        checkoutId: checkout._id.toString(),
        paymentId: capturedPayment.id,
        paymentMethod: capturedPayment.method,
      });

      if (result.inProgress) {
        return NextResponse.json(
          {
            error:
              "Payment finalization is in progress. Retry recovery shortly.",
            code: "PAYMENT_RECONCILIATION_REQUIRED",
            pending: true,
          },
          { status: 409 }
        );
      }

      return NextResponse.json({
        ...result,
        recovered: true,
      });
    }

    // Release only checkouts with zero payment attempts.
    const canAbandon =
      process.env.RAZORPAY_FRESH_CHECKOUT_ENABLED === "true" &&
      Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) &&
      checkout.status === "AWAITING" &&
      !checkout.razorpayPaymentId &&
      gatewayOrder.id === checkout.razorpayOrderId &&
      gatewayOrder.status === "created" &&
      gatewayOrder.attempts === 0 &&
      gatewayOrder.amount_paid === 0 &&
      gatewayOrder.amount === checkout.totalPaise &&
      gatewayOrder.amount_due === checkout.totalPaise &&
      gatewayOrder.currency === checkout.currency &&
      Array.isArray(paymentResult?.items) &&
      paymentResult.items.length === 0;
console.log("[CHECKOUT DEBUG]", {
  featureEnabled:
    process.env.RAZORPAY_FRESH_CHECKOUT_ENABLED === "true",
  webhookConfigured:
    Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
  checkoutStatus: checkout.status,
  gatewayStatus: gatewayOrder.status,
  attempts: gatewayOrder.attempts,
  amountPaid: gatewayOrder.amount_paid,
  gatewayAmount: gatewayOrder.amount,
  storedAmount: checkout.totalPaise,
  amountDue: gatewayOrder.amount_due,
  hasPaymentId: Boolean(checkout.razorpayPaymentId),
  paymentStatuses: payments.map((p) => p.status),
  canAbandon,
});
    if (canAbandon) {
      const updated = await Checkout.updateOne(
        {
          _id: checkout._id,
          userId: decoded.userId.toString(),
          status: "AWAITING",
          razorpayOrderId: checkout.razorpayOrderId,
          razorpayPaymentId: null,
        },
        {
          $set: {
            abandonedAt: checkout.abandonedAt || new Date(),
          },
          $unset: {
            expiresAt: 1,
          },
        }
      );

      if (updated.matchedCount === 1) {
        return NextResponse.json({
          success: true,
          recovered: false,
          pending: false,
          retryAllowed: true,
        });
      }
    }

    // Keep uncertain payments blocked until reconciled.
    return NextResponse.json(
      {
        success: true,
        recovered: false,
        pending: true,
        message:
          "No captured payment is visible yet. Another payment is blocked until this checkout is reconciled.",
      },
      { status: 202 }
    );

  } catch (error) {
    console.error(
      "[PAYMENT-RECOVERY] Recovery error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Payment recovery could not be completed. Retry recovery before starting another payment.",
        code: "PAYMENT_RECONCILIATION_REQUIRED",
      },
      { status: 500 }
    );
  }
}