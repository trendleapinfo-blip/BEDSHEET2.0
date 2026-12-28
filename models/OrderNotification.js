import mongoose from "mongoose";

const OrderNotificationSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    orderRef: {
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
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    processingAt: {
      type: Date,
      default: null,
    },
    processingToken: {
      type: String,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: null,
      maxlength: 160,
    },
    messageId: {
      type: String,
      default: null,
      maxlength: 255,
    },
  },
  { timestamps: true, autoIndex: false }
);

OrderNotificationSchema.index(
  { orderId: 1, type: 1 },
  { unique: true, name: "uniq_order_notification_event" }
);
OrderNotificationSchema.index(
  { status: 1, nextRetryAt: 1, createdAt: 1 },
  { name: "order_notification_retry_queue" }
);
OrderNotificationSchema.index(
  { status: 1, processingAt: 1 },
  { name: "order_notification_processing_lease" }
);

export default mongoose.models.OrderNotification ||
  mongoose.model("OrderNotification", OrderNotificationSchema);
