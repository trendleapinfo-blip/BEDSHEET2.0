import mongoose from "mongoose";
import User from "@/models/User";
import Order from "@/models/Order";
import Checkout from "@/models/Checkout";
import Coupon from "@/models/Coupon";
import PartnerLink from "@/models/PartnerLink";
import { createInvoicedOrder } from "@/lib/invoice";
import {
  enqueueOrderNotifications,
  processOrderNotificationsForOrder,
} from "@/lib/orderNotifications";
import { generateLineItemId } from "@/lib/lineItemId";
import { buildDiscountAllocationSnapshot } from "@/lib/refundCalculation";

const PROCESSING_LEASE_MS = 15 * 60 * 1000;

function existingOrderQuery(checkoutId, paymentId) {
  return {
    $or: [
      { checkoutId: checkoutId.toString() },
      { razorpayPaymentId: paymentId },
    ],
  };
}

function getOrderResult(order, duplicate = false) {
  return {
    success: true,
    duplicate,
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

export async function finalizePurchaseCheckout({ checkoutId, paymentId, paymentMethod, referralCode }) {
  const checkoutObjectId = new mongoose.Types.ObjectId(checkoutId);
  const previousOrder = await Order.findOne(existingOrderQuery(checkoutId, paymentId)).lean();

  if (previousOrder) {
    if (
      previousOrder.checkoutId !== checkoutId.toString() ||
      previousOrder.razorpayPaymentId !== paymentId ||
      previousOrder.orderType !== "BUY"
    ) {
      throw new Error("Payment is already associated with a different order.");
    }
    await Checkout.updateOne(
      { _id: checkoutObjectId, userId: previousOrder.userId },
      {
        $set: { status: "PAID", razorpayPaymentId: paymentId, processingAt: null },
        $unset: { expiresAt: 1 },
      }
    );
    try {
      await processOrderNotificationsForOrder(previousOrder._id.toString());
    } catch (error) {
      console.error(
        "[PURCHASE-FINALIZE] Notification processing deferred:",
        error?.code || error?.name || "UnknownError"
      );
    }
    return getOrderResult(previousOrder, true);
  }

  const staleProcessingBefore = new Date(Date.now() - PROCESSING_LEASE_MS);
  const claimed = await Checkout.findOneAndUpdate(
    {
      _id: checkoutObjectId,
      razorpayPaymentId: { $in: [null, paymentId] },
      $or: [
        { status: { $in: ["AWAITING", "RECONCILIATION_REQUIRED"] } },
        { status: "PROCESSING", processingAt: { $lt: staleProcessingBefore } },
      ],
    },
    {
      $set: {
        status: "PROCESSING",
        razorpayPaymentId: paymentId,
        processingAt: new Date(),
      },
      $unset: { expiresAt: 1 },
    },
    { new: true }
  );

  if (!claimed) {
    const current = await Checkout.findById(checkoutObjectId).select("status").lean();
    if (current?.status === "PAID") {
      const order = await Order.findOne({ checkoutId: checkoutId.toString() }).lean();
      if (order) return getOrderResult(order, true);
    }
    return { success: false, inProgress: true };
  }

  const session = await mongoose.startSession();
  let finalizedOrder;
  let created = false;

  try {
    await session.withTransaction(async () => {
      const checkout = await Checkout.findOne({
        _id: checkoutObjectId,
        status: "PROCESSING",
        razorpayPaymentId: paymentId,
      }).session(session);

      if (!checkout) {
        throw new Error("Checkout processing claim was lost.");
      }

      const duplicate = await Order.findOne(existingOrderQuery(checkoutId, paymentId)).session(session).lean();
      if (duplicate) {
        if (
          duplicate.checkoutId !== checkoutId.toString() ||
          duplicate.razorpayPaymentId !== paymentId ||
          duplicate.orderType !== "BUY"
        ) {
          throw new Error("Payment is already associated with a different order.");
        }
        finalizedOrder = duplicate;
        await enqueueOrderNotifications(finalizedOrder, session);
        await Checkout.updateOne(
          { _id: checkoutObjectId, status: "PROCESSING" },
          { $set: { status: "PAID", processingAt: null } },
          { session }
        );
        return;
      }

      const user = await User.findById(checkout.userId).session(session);
      if (!user) throw new Error("Customer account was not found for this checkout.");

      const codePrefix = checkout.lineItems.some((item) => item.sizeId === "single") ? "SIN" : "DOU";
      const bundleOrderId = `B${codePrefix}PUR-${checkoutId.toString().replace(/-/g, "").toUpperCase()}`;
      const bundleName = checkout.lineItems
        .map((item) => `${item.productName} (${item.sizeId} × ${item.qty})`)
        .join(", ");
      const cookieReferral = (referralCode || "").trim().toUpperCase();
      const orderReferredByCode = user.referredByCode || cookieReferral || null;
      let orderPartnerLinkId = user.partnerLinkId || null;

      if (!orderPartnerLinkId && orderReferredByCode) {
        const partner = await PartnerLink.findOne({
          code: orderReferredByCode,
          status: "ACTIVE",
        }).session(session);
        if (partner) orderPartnerLinkId = partner._id;
      }

      const orderData = {
        bundleOrderId,
        userId: user._id.toString(),
        userName: checkout.deliveryName || user.name,
        phone: checkout.deliveryPhone,
        email: checkout.deliveryEmail,
        bundleName,
        // ── Stamp each line item with its stable lineItemId ──────────────
        // lineItemId is deterministic: sha256(productId:sizeId)[0:16]
        // Required for return/refund item references.
        lineItems: checkout.lineItems.map((item) => ({
          ...item.toObject?.() ?? item,
          lineItemId: generateLineItemId(item.productId, item.sizeId),
        })),
        subtotalRupees: checkout.subtotalRupees,
        shippingRupees: checkout.shippingRupees,
        currency: checkout.currency,
        checkoutId: checkout._id.toString(),
        calculatedRent: checkout.totalRupees,
        depositCharged: 0,
        gst: 0,
        totalAmount: checkout.totalRupees,
        finalPrice: checkout.totalRupees,
        couponCode: checkout.couponCode || null,
        discount: checkout.discountRupees,
        status: "ACTIVE",
        orderType: "BUY",
        itemTier: "BASIC",
        orderCategory: "B2C",
        frequency: "ALL_AT_ONCE",
        duration: "One-time purchase",
        durationMonths: 0,
        dispatchStatus: "PENDING",
        dispatchedAt: null,
        deliveredAt: null,
        startDate: new Date(),
        endDate: null,
        deliveryAddress: checkout.deliveryAddress,
        razorpayPaymentId: paymentId,
        razorpayOrderId: checkout.razorpayOrderId,
        paymentStatus: "CAPTURED",
        paymentMethod,
        referredByCode: orderReferredByCode || undefined,
        partnerLinkId: orderPartnerLinkId || undefined,
      };

      // ── Build immutable discount allocation snapshot ──────────────────
      // Must be built after lineItemId is stamped; stored once and never changed.
      if ((checkout.discountRupees || 0) > 0) {
        orderData.discountAllocation = buildDiscountAllocationSnapshot(
          orderData.lineItems,
          checkout.discountRupees
        );
      }

      finalizedOrder = await createInvoicedOrder(Order, orderData, { session });
      await enqueueOrderNotifications(finalizedOrder, session);
      created = true;

      if (checkout.couponCode) {
        await Coupon.updateOne(
          { code: checkout.couponCode },
          { $inc: { usedCount: 1 } },
          { session }
        );
      }

      if (orderPartnerLinkId) {
        await PartnerLink.updateOne(
          { _id: orderPartnerLinkId },
          {
            $inc: { totalRevenue: checkout.totalRupees },
            $push: {
              orders: {
                orderId: bundleOrderId,
                userId: user._id.toString(),
                userEmail: user.email,
                bundleName,
                amount: checkout.totalRupees,
                orderType: "BUY",
                status: "ACTIVE",
                orderedAt: new Date(),
              },
            },
          },
          { session }
        );
      }

      const userUpdate = {};
      if (!user.address && checkout.deliveryAddress) userUpdate.address = checkout.deliveryAddress;
      if (!user.mobile && checkout.deliveryPhone) userUpdate.mobile = checkout.deliveryPhone;
      if (Object.keys(userUpdate).length) {
        await User.updateOne({ _id: user._id }, { $set: userUpdate }, { session });
      }

      const paidUpdate = await Checkout.updateOne(
        { _id: checkoutObjectId, status: "PROCESSING", razorpayPaymentId: paymentId },
        { $set: { status: "PAID", processingAt: null }, $unset: { expiresAt: 1 } },
        { session }
      );
      if (paidUpdate.modifiedCount !== 1) {
        throw new Error("Checkout could not be marked paid.");
      }

    });
  } catch (error) {
    await Checkout.updateOne(
      { _id: checkoutObjectId, status: "PROCESSING", razorpayPaymentId: paymentId },
      {
        $set: { status: "RECONCILIATION_REQUIRED", processingAt: null },
        $unset: { expiresAt: 1 },
      }
    );
    throw error;
  } finally {
    await session.endSession();
  }

  if (finalizedOrder) {
    try {
      await processOrderNotificationsForOrder(finalizedOrder._id.toString());
    } catch (error) {
      console.error(
        "[PURCHASE-FINALIZE] Notification processing deferred:",
        error?.code || error?.name || "UnknownError"
      );
    }
  }

  return getOrderResult(finalizedOrder, !created);
}
