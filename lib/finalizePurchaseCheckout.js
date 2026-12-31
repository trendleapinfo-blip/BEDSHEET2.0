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
import { GST_CONFIG } from "@/lib/gstCalculator";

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
    // GST breakdown for receipt/confirmation
    gstBreakdown: {
      subtotalRupees:      order.subtotalRupees ?? 0,
      discountRupees:      order.discount ?? 0,
      taxableAmountRupees: order.taxableAmountRupees ?? 0,
      taxType:             order.taxType ?? "IGST",
      gstRatePercent:      order.gstRatePercent ?? 5,
      gstRupees:           order.gstRupees ?? order.gst ?? 0,
      cgstRupees:          order.cgstRupees ?? 0,
      sgstRupees:          order.sgstRupees ?? 0,
      igstRupees:          order.igstRupees ?? 0,
      shippingRupees:      order.shippingRupees ?? 0,
      supplierGSTIN:       order.supplierGSTIN ?? GST_CONFIG.gstin,
      placeOfSupply:       order.placeOfSupply ?? "Inter-state",
    },
    lineItems: (order.lineItems || []).map((item) => ({
      productName: item.productName,
      sizeId: item.sizeId,
      qty: item.qty,
      lineTotal: item.lineTotalRupees,
    })),
    deliveryAddress: order.deliveryAddress,
    userName: order.userName,
    invoiceDate: order.invoiceDate || order.invoice?.issuedAt || order.createdAt,
    orderDate: order.createdAt || order.startDate,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    razorpayPaymentId: order.razorpayPaymentId,
    phone: order.phone,
    email: order.email,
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
      console.error("[PURCHASE-FINALIZE] Notification processing deferred:", error?.code || error?.name || "UnknownError");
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

      const issuedAt = new Date();

      const orderData = {
        bundleOrderId,
        userId: user._id.toString(),
        userName: checkout.deliveryName || user.name,
        phone: checkout.deliveryPhone,
        email: checkout.deliveryEmail,
        bundleName,
        lineItems: checkout.lineItems.map((item) => ({
          ...item.toObject?.() ?? item,
          lineItemId: generateLineItemId(item.productId, item.sizeId),
          hsnCode: "6302",
          lineGstRatePercent: 5,
          // Per-item taxable = proportional share of overall taxable amount
          unitTaxableRupees: item.unitPriceRupees,
          lineTaxRupees: Math.round(item.lineTotalRupees * (checkout.gstRatePercent || 5)) / 100,
        })),
        subtotalRupees:      checkout.subtotalRupees,
        discountRupees:      checkout.discountRupees,
        taxableAmountRupees: checkout.taxableAmountRupees ?? Math.max(0, checkout.subtotalRupees - (checkout.discountRupees || 0)),
        shippingRupees:      checkout.shippingRupees,
        gstRupees:           checkout.gstRupees ?? 0,
        cgstRupees:          checkout.cgstRupees ?? 0,
        sgstRupees:          checkout.sgstRupees ?? 0,
        igstRupees:          checkout.igstRupees ?? 0,
        gstRatePercent:      checkout.gstRatePercent ?? 5,
        taxType:             checkout.taxType ?? "IGST",
        buyerState:          checkout.buyerState ?? null,
        supplierGSTIN:       GST_CONFIG.gstin,
        supplierState:       GST_CONFIG.supplierState,
        placeOfSupply:       checkout.placeOfSupply ?? checkout.buyerState ?? "Inter-state",
        hsnCode:             "6302",
        invoiceDate:         issuedAt,
        currency:            checkout.currency,
        checkoutId:          checkout._id.toString(),
        calculatedRent:      checkout.totalRupees,
        depositCharged:      0,
        gst:                 checkout.gstRupees ?? 0,  // backward compat
        totalAmount:         checkout.totalRupees,
        finalPrice:          checkout.totalRupees,
        couponCode:          checkout.couponCode || null,
        discount:            checkout.discountRupees,
        status:              "ACTIVE",
        orderType:           "BUY",
        itemTier:            "BASIC",
        orderCategory:       "B2C",
        frequency:           "ALL_AT_ONCE",
        duration:            "One-time purchase",
        durationMonths:      0,
        dispatchStatus:      "PENDING",
        dispatchedAt:        null,
        deliveredAt:         null,
        startDate:           new Date(),
        endDate:             null,
        deliveryAddress:     checkout.deliveryAddress,
        razorpayPaymentId:   paymentId,
        razorpayOrderId:     checkout.razorpayOrderId,
        paymentStatus:       "CAPTURED",
        paymentMethod,
        referredByCode:      orderReferredByCode || undefined,
        partnerLinkId:       orderPartnerLinkId || undefined,
      };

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
      console.error("[PURCHASE-FINALIZE] Notification processing deferred:", error?.code || error?.name || "UnknownError");
    }
  }

  return getOrderResult(finalizedOrder, !created);
}
