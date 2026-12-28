/**
 * ReturnNotification — Outbox for D2C return, cancellation and refund emails.
 *
 * Separate from OrderNotification (which handles order confirmation emails)
 * to avoid conflicts with its (orderId, type) unique index.
 *
 * Unique index: (orderId, type, refId) — allows multiple notifications of the
 * same type for different requests on the same order (e.g. two return requests).
 *
 * Uses the same retry/backoff pattern as OrderNotification.
 *
 * Required Atlas index (apply before enabling notifications):
 *   { orderId: 1, type: 1, refId: 1 } unique
 *   { status: 1, nextRetryAt: 1, createdAt: 1 }
 *   { status: 1, processingAt: 1 }
 */
import mongoose from "mongoose";

const ReturnNotificationSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    // The specific request or refund ID (e.g. CR-RET-2025-000001, CR-REF-2025-000001)
    refId: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "PROCESSING", "SENT", "SKIPPED", "FAILED"],
      default: "PENDING",
      required: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    lastAttemptAt: { type: Date, default: null },
    nextRetryAt:   { type: Date, default: null },
    processingAt:  { type: Date, default: null },
    processingToken: { type: String, default: null },
    sentAt:        { type: Date, default: null },
    failureReason: { type: String, default: null, maxlength: 160 },
    messageId:     { type: String, default: null, maxlength: 255 },
  },
  { timestamps: true, autoIndex: false }
);

ReturnNotificationSchema.index(
  { orderId: 1, type: 1, refId: 1 },
  { unique: true, name: "uniq_return_notification_event" }
);
ReturnNotificationSchema.index(
  { status: 1, nextRetryAt: 1, createdAt: 1 },
  { name: "return_notification_retry_queue" }
);
ReturnNotificationSchema.index(
  { status: 1, processingAt: 1 },
  { name: "return_notification_processing_lease" }
);

export default mongoose.models.ReturnNotification ||
  mongoose.model("ReturnNotification", ReturnNotificationSchema);
