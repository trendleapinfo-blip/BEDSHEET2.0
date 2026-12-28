import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import Order from "@/models/Order";
import CancellationRequest from "@/models/CancellationRequest";
import { RETURN_WINDOW_MS } from "@/lib/returnConstants";

const PAGE_SIZE = 10;

const DISPATCHED_STATUSES = new Set([
  "DISPATCHED",
  "DELIVERED",
  "IN_TRANSIT",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
]);

export async function GET(request) {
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
        { error: "Session expired." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedPage = Number(searchParams.get("page") || 1);

    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    await dbConnect();

    const filter = {
      userId: decoded.userId.toString(),
      orderType: "BUY",
      paymentStatus: "CAPTURED",
      status: { $in: ["DELIVERED", "ACTIVE"] },
    };

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .select(
          "bundleOrderId status deliveredAt dispatchedAt dispatchStatus lineItems totalAmount finalPrice discount discountAllocation razorpayPaymentId returnSummary cancellationSummary"
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),

      Order.countDocuments(filter),
    ]);

    const activeCancellations = await CancellationRequest.find({
      orderId: {
        $in: orders.map((order) => order._id),
      },
      status: {
        $nin: ["REJECTED", "COMPLETED"],
      },
    })
      .select("orderId")
      .lean();

    const activeCancellationOrderIds = new Set(
      activeCancellations.map((entry) =>
        entry.orderId.toString()
      )
    );

    const now = new Date();

    const result = orders.map((order) => {
      let eligibility = "NOT_DELIVERED";
      let returnWindowExpiresAt = null;

      if (!order.razorpayPaymentId) {
        eligibility = "PAYMENT_ISSUE";
      } else if (order.returnSummary?.hasActiveRequest) {
        eligibility = "HAS_ACTIVE_REQUEST";
      } else if (order.status === "DELIVERED") {
        if (!order.deliveredAt) {
          eligibility = "MANUAL_REVIEW";
        } else {
          const expiry = new Date(
            order.deliveredAt.getTime() + RETURN_WINDOW_MS
          );

          returnWindowExpiresAt = expiry;

          eligibility =
            now > expiry ? "WINDOW_EXPIRED" : "ELIGIBLE";
        }
      }

      // Cancellation eligibility is independent of return eligibility.
      const hasActiveCancellation =
        Boolean(order.cancellationSummary?.hasActiveRequest) ||
        activeCancellationOrderIds.has(order._id.toString());

      const alreadyDispatched =
        Boolean(order.dispatchedAt) ||
        DISPATCHED_STATUSES.has(order.dispatchStatus);

      const alreadyDelivered =
        order.status === "DELIVERED" ||
        Boolean(order.deliveredAt);

      let cancellationReason = null;

      if (hasActiveCancellation) {
        cancellationReason =
          "A cancellation request already exists.";
      } else if (alreadyDelivered) {
        cancellationReason =
          "Delivered orders cannot be cancelled.";
      } else if (alreadyDispatched) {
        cancellationReason =
          "This order has already been dispatched.";
      } else if (!order.razorpayPaymentId) {
        cancellationReason =
          "Payment reference requires manual review.";
      } else if (order.status !== "ACTIVE") {
        cancellationReason =
          "Cancellation is unavailable for this order.";
      }

      const canCancel = cancellationReason === null;

      const lineItems = (order.lineItems || []).map((li) => ({
        lineItemId: li.lineItemId,
        productName: li.productName,
        sizeId: li.sizeId,
        qty: li.qty,
        unitPriceRupees: li.unitPriceRupees,
        lineTotalRupees: li.lineTotalRupees,
        previouslyReturnedQty:
          order.returnSummary?.returnedQty?.[li.lineItemId] || 0,
      }));

      return {
        orderId: order._id.toString(),
        bundleOrderId: order.bundleOrderId,
        status: order.status,

        deliveredAt: order.deliveredAt ?? null,
        dispatchedAt: order.dispatchedAt ?? null,

        returnWindowExpiresAt,
        eligibility,

        canCancel,
        cancellationReason,

        hasDiscount: (order.discount || 0) > 0,
        totalAmountRupees:
          order.totalAmount ?? order.finalPrice,

        lineItems,
      };
    });

    return NextResponse.json({
      success: true,
      orders: result,
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });

  } catch (err) {
    console.error(
      "[GET /api/user/returns/eligible]",
      err
    );

    return NextResponse.json(
      { error: "Could not load eligible orders." },
      { status: 500 }
    );
  }
}