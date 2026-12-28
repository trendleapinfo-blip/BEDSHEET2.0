import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import BrandSettings from "@/models/BrandSettings";
import Order from "@/models/Order";
import ReturnRequest from "@/models/ReturnRequest";
import CancellationRequest from "@/models/CancellationRequest";
import PurchaseRefund from "@/models/PurchaseRefund";
import ReplacementRequest from "@/models/ReplacementRequest";
import OrderNotification from "@/models/OrderNotification";
import ReturnNotification from "@/models/ReturnNotification";
import {
  sendD2COrderConfirmationEmail,
  sendNewOrderEmailToAdmin,
  sendReturnRequestReceivedEmail,
  sendReturnRequestApprovedEmail,
  sendReturnRequestRejectedEmail,
  sendRefundInitiatedEmail,
  sendRefundProcessedEmail,
  sendRefundFailedEmail,
  sendReplacementDispatchedEmail,
} from "@/lib/mailer";

const CUSTOMER_CONFIRMATION = "CUSTOMER_ORDER_CONFIRMATION";
const ADMIN_NEW_ORDER = "ADMIN_NEW_ORDER";

// ── Return / Cancellation / Refund notification types ──────────────────────
// Deduplication key for these is (orderId, type, orderRef=requestId/refundId)
// so multiple legitimate requests against the same order get separate notifications.
const RETURN_RECEIVED        = "RETURN_RECEIVED";
const RETURN_APPROVED        = "RETURN_APPROVED";
const RETURN_REJECTED        = "RETURN_REJECTED";
const CANCELLATION_RECEIVED  = "CANCELLATION_RECEIVED";
const CANCELLATION_APPROVED  = "CANCELLATION_APPROVED";
const CANCELLATION_REJECTED  = "CANCELLATION_REJECTED";
const REFUND_INITIATED       = "REFUND_INITIATED";
const REFUND_PROCESSED       = "REFUND_PROCESSED";   // only after webhook confirmation
const REFUND_FAILED          = "REFUND_FAILED";
const REPLACEMENT_DISPATCHED = "REPLACEMENT_DISPATCHED";
const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_MINUTES = [1, 5, 30, 120];
const PROCESSING_LEASE_MS = 15 * 60 * 1000;
const BATCH_LIMIT = 25;

function createDeliveryError(code) {
  const error = new Error("Order notification could not be delivered.");
  error.code = code;
  return error;
}

function failureReason(error) {
  const allowedCodes = new Set([
    "SMTP_CONFIG_MISSING",
    "ADMIN_RECIPIENT_MISSING",
    "RECIPIENT_INVALID",
    "ORDER_NOT_ELIGIBLE",
    "ECONNECTION",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "ESOCKET",
    "EAUTH",
  ]);
  return allowedCodes.has(error?.code)
    ? `Delivery failed (${error.code})`
    : "Delivery failed";
}

function isValidEmail(value) {
  return typeof value === "string" &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function getApplicationBaseUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://closetrush.in";
  let url;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw createDeliveryError("INVALID_APP_URL");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw createDeliveryError("INVALID_APP_URL");
  }
  return url.origin;
}

function getNotificationRecipients(settings) {
  const configured = process.env.ORDER_NOTIFICATION_EMAIL?.trim();
  const recipientList = configured
    ? configured.split(/[;,]/).map((email) => email.trim()).filter(Boolean)
    : [settings?.contactEmail].filter(Boolean);

  if (!recipientList.length) {
    throw createDeliveryError("ADMIN_RECIPIENT_MISSING");
  }
  if (recipientList.some((email) => !isValidEmail(email))) {
    throw createDeliveryError("RECIPIENT_INVALID");
  }
  return recipientList;
}

async function claimNotification(notificationId, now = new Date()) {
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  const processingToken = randomUUID();
  return OrderNotification.findOneAndUpdate(
    {
      _id: notificationId,
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        { status: "PENDING" },
        { status: "FAILED", nextRetryAt: { $lte: now } },
        { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
      ],
    },
    {
      $set: {
        status: "PROCESSING",
        lastAttemptAt: now,
        processingAt: now,
        processingToken,
        nextRetryAt: null,
        failureReason: null,
      },
      $inc: { attempts: 1 },
    },
    { new: true }
  ).lean();
}
async function claimReturnNotification(notificationId, now = new Date()) {
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  const processingToken = randomUUID();
  return ReturnNotification.findOneAndUpdate(
    {
      _id: notificationId,
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        { status: "PENDING" },
        { status: "FAILED", nextRetryAt: { $lte: now } },
        { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
      ],
    },
    {
      $set: {
        status: "PROCESSING",
        lastAttemptAt: now,
        processingAt: now,
        processingToken,
        nextRetryAt: null,
        failureReason: null,
      },
      $inc: { attempts: 1 },
    },
    { new: true }
  ).lean();
}

async function deliverNotification(notification) {
  const order = await Order.findById(notification.orderId).lean();
  // For ADMIN_NEW_ORDER on legacy RENT orders, skip gracefully rather than retrying.
  if (!order) {
    throw createDeliveryError("ORDER_NOT_ELIGIBLE");
  }
  if (order.orderType !== "BUY") {
    // Legacy rental orders predate D2C emails. Throw ORDER_NOT_ELIGIBLE so
    // processNotification can mark the record SKIPPED (terminal, no retry).
    const error = new Error("Order notification skipped for non-BUY order.");
    error.code = "ORDER_NOT_ELIGIBLE";
    throw error;
  }
  if (order.paymentStatus !== "CAPTURED") {
    throw createDeliveryError("ORDER_NOT_ELIGIBLE");
  }

  const baseUrl = getApplicationBaseUrl();
  if (notification.type === CUSTOMER_CONFIRMATION) {
    if (!isValidEmail(order.email)) {
      throw createDeliveryError("RECIPIENT_INVALID");
    }
    return sendD2COrderConfirmationEmail(order.email, order, {
      orderUrl: `${baseUrl}/dashboard`,
      invoiceUrl: `${baseUrl}/api/user/quote/pdf?orderId=${encodeURIComponent(order.bundleOrderId)}`,
    });
  }

  if (notification.type === ADMIN_NEW_ORDER) {
    const settings = await BrandSettings.findOne().select("contactEmail").lean();
    const recipients = getNotificationRecipients(settings);
    return sendNewOrderEmailToAdmin(
      recipients.join(", "),
      order,
      `${baseUrl}/admin`
    );
  }

  // ── Return / Cancellation / Refund types ──────────────────────────────────
  // These fetch their own record using notification.orderRef as the request/refund ID.
  // The order's email is used as the customer recipient.
  const customerEmail = order.email;
  const customerName  = order.userName || "Valued Customer";
  const dashboardUrl  = `${baseUrl}/dashboard`;
  const supportUrl    = `${baseUrl}/dashboard`;
  const requestId     = notification.orderRef; // holds requestId/refundId for these types

  if (notification.type === RETURN_RECEIVED) {
    const req = await ReturnRequest.findOne({ returnRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReturnRequestReceivedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      reason:   req.returnReason,
      resolution: req.preferredResolution,
      shippingNote: req.shippingResponsibility === "COMPANY"
        ? "Free return pickup will be arranged by ClosetRush."
        : "Return shipping charges will be disclosed before the pickup is confirmed.",
      dashboardUrl,
    });
  }

  if (notification.type === RETURN_APPROVED) {
    const req = await ReturnRequest.findOne({ returnRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReturnRequestApprovedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      approvedResolution: req.approvedResolution || req.preferredResolution,
      shippingNote: req.shippingResponsibility === "COMPANY"
        ? "We will arrange free pickup from your delivery address."
        : "Return shipping charges will be communicated before the pickup.",
      dashboardUrl,
    });
  }

  if (notification.type === RETURN_REJECTED) {
    const req = await ReturnRequest.findOne({ returnRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReturnRequestRejectedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      rejectionReason: req.rejectionReason || null,
      dashboardUrl,
    });
  }

  if (notification.type === CANCELLATION_RECEIVED) {
    const req = await CancellationRequest.findOne({ cancellationRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    // Reuse RETURN_RECEIVED template with cancellation-specific wording
    return sendReturnRequestReceivedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      reason:   req.cancellationReason,
      resolution: "Full refund to original payment method",
      shippingNote: "Your order will not be cancelled until our team reviews and confirms the request.",
      dashboardUrl,
    });
  }

  if (notification.type === CANCELLATION_APPROVED) {
    const req = await CancellationRequest.findOne({ cancellationRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReturnRequestApprovedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      approvedResolution: "Full refund to original payment method",
      shippingNote: "Your order has been cancelled. The refund will be processed shortly.",
      dashboardUrl,
    });
  }

  if (notification.type === CANCELLATION_REJECTED) {
    const req = await CancellationRequest.findOne({ cancellationRequestId: requestId }).lean();
    if (!req) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReturnRequestRejectedEmail(customerEmail, {
      customerName,
      requestId,
      orderRef: order.bundleOrderId,
      rejectionReason: req.rejectionReason || "The order may have already been dispatched.",
      dashboardUrl,
    });
  }

  if (notification.type === REFUND_INITIATED) {
    const refund = await PurchaseRefund.findOne({ refundRef: requestId }).lean();
    if (!refund) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendRefundInitiatedEmail(customerEmail, {
      customerName,
      refundRef:    requestId,
      orderRef:     order.bundleOrderId,
      amountRupees: refund.approvedAmountPaise != null
        ? `₹${(refund.approvedAmountPaise / 100).toLocaleString("en-IN")}`
        : "—",
      dashboardUrl,
    });
  }

  if (notification.type === REFUND_PROCESSED) {
    // This type is only enqueued from the webhook AFTER Razorpay confirms PROCESSED.
    // Never send this from an initiate route or admin approval.
    const refund = await PurchaseRefund.findOne({ refundRef: requestId }).lean();
    if (!refund || refund.status !== "PROCESSED") throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendRefundProcessedEmail(customerEmail, {
      customerName,
      refundRef:    requestId,
      orderRef:     order.bundleOrderId,
      amountRupees: refund.actualRefundedPaise != null
        ? `₹${(refund.actualRefundedPaise / 100).toLocaleString("en-IN")}`
        : "—",
      dashboardUrl,
    });
  }

  if (notification.type === REFUND_FAILED) {
    const refund = await PurchaseRefund.findOne({ refundRef: requestId }).lean();
    if (!refund) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendRefundFailedEmail(customerEmail, {
      customerName,
      refundRef:     requestId,
      orderRef:      order.bundleOrderId,
      failureReason: refund.failureReason || null,
      supportUrl,
    });
  }

  if (notification.type === REPLACEMENT_DISPATCHED) {
    const rep = await ReplacementRequest.findOne({ replacementRequestId: requestId }).lean();
    if (!rep) throw createDeliveryError("ORDER_NOT_ELIGIBLE");
    if (!isValidEmail(customerEmail)) throw createDeliveryError("RECIPIENT_INVALID");
    return sendReplacementDispatchedEmail(customerEmail, {
      customerName,
      replacementRequestId: requestId,
      orderRef:    order.bundleOrderId,
      trackingRef: rep.trackingRef || null,
      dashboardUrl,
    });
  }

  throw createDeliveryError("ORDER_NOT_ELIGIBLE");
}

async function processNotification(notificationId) {
  const notification = await claimNotification(notificationId);
  if (!notification) return null;
  try {
    const info = await deliverNotification(notification);
    await OrderNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "SENT",
          sentAt: new Date(),
          messageId: info?.messageId || null,
          processingAt: null,
          processingToken: null,
          nextRetryAt: null,
          failureReason: null,
        },
      }
    );
    return { status: "SENT", type: notification.type };
  } catch (error) {
    // ORDER_NOT_ELIGIBLE for a non-BUY order: mark as terminal to stop retrying.
    // Handles legacy OrderNotification records created for RENT orders.
    if (error?.code === "ORDER_NOT_ELIGIBLE") {
      const orderCheck = await Order.findById(notification.orderId).select("orderType").lean();
      if (orderCheck && orderCheck.orderType !== "BUY") {
        await OrderNotification.updateOne(
          { _id: notification._id, status: "PROCESSING", processingToken: notification.processingToken },
          { $set: { status: "SENT", sentAt: new Date(), processingAt: null, processingToken: null, nextRetryAt: null, failureReason: "Skipped: not a D2C BUY order" } }
        );
        return { status: "SKIPPED", type: notification.type };
      }
    }
    const attempt = notification.attempts;
    const nextRetryAt = attempt < MAX_ATTEMPTS
      ? new Date(Date.now() + RETRY_DELAYS_MINUTES[attempt - 1] * 60 * 1000)
      : null;
    await OrderNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "FAILED",
          processingAt: null,
          processingToken: null,
          nextRetryAt,
          failureReason: failureReason(error),
        },
      }
    );
    console.error(
      `[ORDER-NOTIFICATION] ${notification.type} delivery failed (attempt ${attempt}; ${failureReason(error)}).`
    );
    return { status: "FAILED", type: notification.type };
  }
}
async function processReturnNotification(notificationId) {
  const notification = await claimReturnNotification(notificationId);
  if (!notification) return null;
  // Build a synthetic shape deliverNotification understands:
  // it reads notification.orderRef for request/refund IDs — map refId to orderRef.
  const deliverable = { ...notification, orderRef: notification.refId };
  try {
    const info = await deliverNotification(deliverable);
    await ReturnNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "SENT",
          sentAt: new Date(),
          messageId: info?.messageId || null,
          processingAt: null,
          processingToken: null,
          nextRetryAt: null,
          failureReason: null,
        },
      }
    );
    return { status: "SENT", type: notification.type };
  } catch (error) {
    const attempt = notification.attempts;
    const nextRetryAt = attempt < MAX_ATTEMPTS
      ? new Date(Date.now() + RETRY_DELAYS_MINUTES[attempt - 1] * 60 * 1000)
      : null;
    await ReturnNotification.updateOne(
      {
        _id: notification._id,
        status: "PROCESSING",
        processingToken: notification.processingToken,
      },
      {
        $set: {
          status: "FAILED",
          processingAt: null,
          processingToken: null,
          nextRetryAt,
          failureReason: failureReason(error),
        },
      }
    );
    console.error(
      `[RETURN-NOTIFICATION] ${notification.type} delivery failed (attempt ${attempt}; ${failureReason(error)}).`
    );
    return { status: "FAILED", type: notification.type };
  }
}
export async function enqueueOrderNotifications(order, session) {
  const notifications = [CUSTOMER_CONFIRMATION, ADMIN_NEW_ORDER].map((type) => ({
    updateOne: {
      filter: { orderId: order._id, type },
      update: {
        $setOnInsert: {
          orderId: order._id,
          orderRef: order.bundleOrderId,
          type,
          status: "PENDING",
          attempts: 0,
        },
      },
      upsert: true,
    },
  }));
  await OrderNotification.bulkWrite(notifications, { session, ordered: true });
}

export async function processOrderNotificationsForOrder(orderId) {
  const notifications = await OrderNotification.find({
    orderId: new mongoose.Types.ObjectId(orderId),
  }).select("_id").lean();
  const results = [];
  for (const notification of notifications) {
    const result = await processNotification(notification._id);
    if (result) results.push(result);
  }
  return results;
}

export async function processPendingOrderNotifications() {
  const now = new Date();
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  await OrderNotification.updateMany(
    {
      status: "PROCESSING",
      processingAt: { $lte: staleProcessingBefore },
      attempts: { $gte: MAX_ATTEMPTS },
    },
    {
      $set: {
        status: "FAILED",
        processingAt: null,
        processingToken: null,
        nextRetryAt: null,
        failureReason: "Delivery attempt limit reached after abandoned processing",
      }
    }
  );

  const pending = await OrderNotification.find({
    attempts: { $lt: MAX_ATTEMPTS },
    $or: [
      { status: "PENDING" },
      { status: "FAILED", nextRetryAt: { $lte: now } },
      { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
    ],
  })
    .sort({ createdAt: 1 })
    .limit(BATCH_LIMIT)
    .select("_id")
    .lean();

  const results = [];
  for (const notification of pending) {
    const result = await processNotification(notification._id);
    if (result) results.push(result);
  }
  return results;
}

// ── Return / Cancellation / Refund enqueue helpers ────────────────────────────
//
// Deduplication key: (orderId, type, orderRef=requestId/refundId)
// This ensures one notification per event per specific request, not per order.
// Multiple return requests on the same order each get their own notifications.
// Existing order notifications use (orderId, type) with no orderRef filter —
// that behaviour is unchanged because enqueueOrderNotifications never sets orderRef.

/**
 * Enqueue a single return/refund notification.
 * Uses upsert on (orderId, type, orderRef) so the same event is never queued twice.
 *
 * @param {mongoose.Types.ObjectId} orderId
 * @param {string} orderRef      — the specific requestId or refundId (NOT bundleOrderId)
 * @param {string} type          — one of the RETURN_* / REFUND_* constants above
 * @param {mongoose.ClientSession} [session]
 */
async function enqueueReturnNotification(orderId, refId, type, session) {
  await ReturnNotification.updateOne(
    { orderId, type, refId },
    {
      $setOnInsert: {
        orderId,
        refId,
        type,
        status:   "PENDING",
        attempts: 0,
      },
    },
    { upsert: true, ...(session ? { session } : {}) }
  );
}

export async function enqueueReturnRequestReceived(orderId, returnRequestId, session) {
  await enqueueReturnNotification(orderId, returnRequestId, RETURN_RECEIVED, session);
  // Fire immediately (non-critical — do not block the caller)
  setImmediate(() => processOrderNotificationsForRef(orderId, returnRequestId, RETURN_RECEIVED).catch(console.error));
}

export async function enqueueReturnRequestApproved(orderId, returnRequestId) {
  await enqueueReturnNotification(orderId, returnRequestId, RETURN_APPROVED);
  setImmediate(() => processOrderNotificationsForRef(orderId, returnRequestId, RETURN_APPROVED).catch(console.error));
}

export async function enqueueReturnRequestRejected(orderId, returnRequestId) {
  await enqueueReturnNotification(orderId, returnRequestId, RETURN_REJECTED);
  setImmediate(() => processOrderNotificationsForRef(orderId, returnRequestId, RETURN_REJECTED).catch(console.error));
}

export async function enqueueCancellationReceived(orderId, cancellationRequestId, session) {
  await enqueueReturnNotification(orderId, cancellationRequestId, CANCELLATION_RECEIVED, session);
  setImmediate(() => processOrderNotificationsForRef(orderId, cancellationRequestId, CANCELLATION_RECEIVED).catch(console.error));
}

export async function enqueueCancellationApproved(orderId, cancellationRequestId) {
  await enqueueReturnNotification(orderId, cancellationRequestId, CANCELLATION_APPROVED);
  setImmediate(() => processOrderNotificationsForRef(orderId, cancellationRequestId, CANCELLATION_APPROVED).catch(console.error));
}

export async function enqueueCancellationRejected(orderId, cancellationRequestId) {
  await enqueueReturnNotification(orderId, cancellationRequestId, CANCELLATION_REJECTED);
  setImmediate(() => processOrderNotificationsForRef(orderId, cancellationRequestId, CANCELLATION_REJECTED).catch(console.error));
}

export async function enqueueRefundInitiated(orderId, refundRef) {
  await enqueueReturnNotification(orderId, refundRef, REFUND_INITIATED);
  setImmediate(() => processOrderNotificationsForRef(orderId, refundRef, REFUND_INITIATED).catch(console.error));
}

/** Only call after Razorpay webhook confirms PROCESSED — never from initiate route */
export async function enqueueRefundProcessed(orderId, refundRef) {
  await enqueueReturnNotification(orderId, refundRef, REFUND_PROCESSED);
  setImmediate(() => processOrderNotificationsForRef(orderId, refundRef, REFUND_PROCESSED).catch(console.error));
}

export async function enqueueRefundFailed(orderId, refundRef) {
  await enqueueReturnNotification(orderId, refundRef, REFUND_FAILED);
  setImmediate(() => processOrderNotificationsForRef(orderId, refundRef, REFUND_FAILED).catch(console.error));
}

export async function enqueueReplacementDispatched(orderId, replacementRequestId) {
  await enqueueReturnNotification(orderId, replacementRequestId, REPLACEMENT_DISPATCHED);
  setImmediate(() => processOrderNotificationsForRef(orderId, replacementRequestId, REPLACEMENT_DISPATCHED).catch(console.error));
}

/** Process a specific (orderId, orderRef, type) notification immediately. */
async function processOrderNotificationsForRef(orderId, refId, type) {
  const notification = await ReturnNotification.findOne({
    orderId: new mongoose.Types.ObjectId(orderId),
    refId,
    type,
    status: { $in: ["PENDING", "FAILED"] },
  }).select("_id").lean();
  if (notification) await processReturnNotification(notification._id);
}

export async function processPendingReturnNotifications() {
  const now = new Date();
  const staleProcessingBefore = new Date(now.getTime() - PROCESSING_LEASE_MS);
  // Reset stale processing leases that exhausted attempts
  await ReturnNotification.updateMany(
    {
      status: "PROCESSING",
      processingAt: { $lte: staleProcessingBefore },
      attempts: { $gte: MAX_ATTEMPTS },
    },
    {
      $set: {
        status: "FAILED",
        processingAt: null,
        processingToken: null,
        nextRetryAt: null,
        failureReason: "Delivery attempt limit reached after abandoned processing",
      },
    }
  );
  const pending = await ReturnNotification.find({
    attempts: { $lt: MAX_ATTEMPTS },
    $or: [
      { status: "PENDING" },
      { status: "FAILED", nextRetryAt: { $lte: now } },
      { status: "PROCESSING", processingAt: { $lte: staleProcessingBefore } },
    ],
  })
    .sort({ createdAt: 1 })
    .limit(BATCH_LIMIT)
    .select("_id")
    .lean();
  const results = [];
  for (const notification of pending) {
    const result = await processReturnNotification(notification._id);
    if (result) results.push(result);
  }
  return results;
}