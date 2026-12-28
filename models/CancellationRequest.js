/**
 * CancellationRequest — D2C purchase cancellation lifecycle.
 *
 * A cancellation is only valid before the order has been dispatched.
 * "Dispatched" means dispatchedAt is set on the Order — not merely
 * dispatchStatus === "DISPATCHED" (which is a default string in historical orders).
 *
 * Concurrency: approval and dispatch are made mutually exclusive by an atomic
 * findOneAndUpdate on the Order that checks dispatchedAt === null and sets
 * cancellationSummary.hasActiveRequest atomically before dispatch proceeds.
 *
 * Status lifecycle:
 *   REQUESTED
 *     → APPROVED    (admin approves; order not yet dispatched)
 *     → REJECTED    (admin rejects; or order already dispatched — terminal)
 *   APPROVED
 *     → REFUND_INITIATED (PurchaseRefund created)
 *     → COMPLETED         (refund processed)
 *   REJECTED / COMPLETED  — terminal
 */

import mongoose from "mongoose";
import {
  CANCELLATION_REASONS,
  CANCELLATION_STATUSES,
} from "@/lib/returnConstants";

export { CANCELLATION_REASONS, CANCELLATION_STATUSES };

const StatusHistoryEntrySchema = new mongoose.Schema(
  {
    status:    { type: String, required: true },
    timestamp: { type: Date,   default: Date.now },
    actorId:   { type: String, default: null },
    actorRole: { type: String, default: null },
    note:      { type: String, default: null, maxlength: 500 },
  },
  { _id: false }
);

const CancellationRequestSchema = new mongoose.Schema(
  {
    // ── Identifiers ────────────────────────────────────────────────────
    cancellationRequestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      // Format: CR-CXL-YYYY-NNNNNN
    },

    // ── References (immutable after creation) ─────────────────────────
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
    },
    orderRef: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    userId: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    // Financial reference — immutable
    razorpayPaymentId: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    capturedAmountPaise: {
      type: Number,
      required: true,
      immutable: true,
    },

    // ── Eligibility snapshot ───────────────────────────────────────────
    // Captured at request creation — do not recompute later
    eligibilitySnapshot: {
      dispatchedAtWasNull:  { type: Boolean, required: true },
      dispatchedAtValue:    { type: Date,    default: null },
      orderStatus:          { type: String,  required: true },
      capturedAt:           { type: Date,    default: Date.now },
    },

    // ── Cancellation reason ────────────────────────────────────────────
    cancellationReason: {
      type: String,
      enum: Object.values(CANCELLATION_REASONS),
      required: true,
    },
    customerNotes: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },

    // ── Admin review ───────────────────────────────────────────────────
    adminApprovedBy:  { type: String, default: null, trim: true },
    adminApprovedAt:  { type: Date,   default: null },
    adminRejectedBy:  { type: String, default: null, trim: true },
    adminRejectedAt:  { type: Date,   default: null },
    rejectionReason:  { type: String, default: null, maxlength: 500 },
    adminNotes:       { type: String, default: null, maxlength: 500 },

    // ── Refund reference ───────────────────────────────────────────────
    purchaseRefundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PurchaseRefund",
      default: null,
    },

    // ── Status ─────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: CANCELLATION_STATUSES,
      default: "REQUESTED",
      required: true,
    },
    statusHistory: {
      type: [StatusHistoryEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

// ── Indexes ──────────────────────────────────────────────────────────────
// Only one active cancellation per order at a time (enforced at app layer)
CancellationRequestSchema.index(
  { orderId: 1 },
  { name: "cancellation_by_order" }
);
CancellationRequestSchema.index(
  { userId: 1, createdAt: -1 },
  { name: "cancellation_by_user" }
);
CancellationRequestSchema.index(
  { status: 1, createdAt: -1 },
  { name: "cancellation_by_status" }
);

export default mongoose.models.CancellationRequest ||
  mongoose.model("CancellationRequest", CancellationRequestSchema);
