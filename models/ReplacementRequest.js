/**
 * ReplacementRequest — D2C replacement order lifecycle.
 *
 * A replacement is an alternative resolution to a return: instead of a refund,
 * the customer receives the same (or equivalent) product.
 *
 * Limitation: The current codebase has no D2C inventory management system.
 * ReplacementRequest is modelled for correctness but stock reservation and
 * dispatch are NOT implemented in Phase 2. Any stock reservation field is
 * descriptive only — no actual inventory deduction occurs.
 *
 * Status lifecycle:
 *   REQUESTED
 *     → APPROVED      (admin approves; stock check required before this)
 *     → REJECTED      (no stock, or policy rejection)
 *   APPROVED
 *     → STOCK_RESERVED    (future: inventory system reserves SKUs)
 *     → DISPATCHED        (replacement order shipped — skips reservation if manual)
 *   STOCK_RESERVED
 *     → DISPATCHED
 *   DISPATCHED
 *     → DELIVERED
 *     → FAILED
 *   DELIVERED  — terminal
 *   FAILED     — terminal
 *   REJECTED   — terminal
 */

import mongoose from "mongoose";

export const REPLACEMENT_STATUSES = Object.freeze([
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "STOCK_RESERVED",
  "DISPATCHED",
  "DELIVERED",
  "FAILED",
]);

const ReplacementItemSchema = new mongoose.Schema(
  {
    // Original item being replaced
    lineItemId:      { type: String, required: true, trim: true },
    productId:       { type: String, required: true, trim: true },
    productName:     { type: String, required: true, trim: true },
    sizeId:          { type: String, required: true, trim: true },
    requestedQty:    { type: Number, required: true, min: 1 },
    // Replacement item (defaults to same product — may differ if wrong-item return)
    replacementProductId:   { type: String, default: null, trim: true },
    replacementSizeId:      { type: String, default: null, trim: true },
    replacementProductName: { type: String, default: null, trim: true },
    // Stock reservation reference — descriptive only in Phase 2
    stockReservationRef:    { type: String, default: null, trim: true },
  },
  { _id: false }
);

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

const ReplacementRequestSchema = new mongoose.Schema(
  {
    // ── Identifiers ────────────────────────────────────────────────────
    replacementRequestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      // Format: CR-RPL-YYYY-NNNNNN
    },

    // ── References (immutable) ─────────────────────────────────────────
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
    returnRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReturnRequest",
      required: true,
      immutable: true,
    },
    userId: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // ── Replacement items ──────────────────────────────────────────────
    replacementItems: {
      type: [ReplacementItemSchema],
      required: true,
    },

    // ── Admin review ───────────────────────────────────────────────────
    adminApprovedBy:  { type: String, default: null, trim: true },
    adminApprovedAt:  { type: Date,   default: null },
    adminRejectedBy:  { type: String, default: null, trim: true },
    adminRejectedAt:  { type: Date,   default: null },
    rejectionReason:  { type: String, default: null, maxlength: 500 },
    adminNotes:       { type: String, default: null, maxlength: 500 },

    // ── Fulfilment references ──────────────────────────────────────────
    // References the new Order created for the replacement dispatch
    // Null until replacement is physically dispatched
    replacementOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    trackingRef:  { type: String, default: null, trim: true },
    dispatchedAt: { type: Date,   default: null },
    deliveredAt:  { type: Date,   default: null },

    // ── PHASE 2 NOTE ───────────────────────────────────────────────────
    // Stock reservation is NOT implemented. This field documents the intent.
    // Phase 3 must integrate with a D2C inventory/product management system.
    stockReservationStatus: {
      type: String,
      enum: ["NOT_RESERVED", "RESERVED", "RELEASED", "FULFILLED"],
      default: "NOT_RESERVED",
    },
    stockReservationNote: {
      type: String,
      default: "Phase 2: No inventory management system exists. Manual stock check required before approval.",
      maxlength: 500,
    },

    // ── Status ─────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: REPLACEMENT_STATUSES,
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

ReplacementRequestSchema.index(
  { orderId: 1 },
  { name: "replacement_by_order" }
);
ReplacementRequestSchema.index(
  { returnRequestId: 1 },
  { unique: true, name: "replacement_by_return_unique" }
  // One replacement per return request
);
ReplacementRequestSchema.index(
  { userId: 1, createdAt: -1 },
  { name: "replacement_by_user" }
);

export default mongoose.models.ReplacementRequest ||
  mongoose.model("ReplacementRequest", ReplacementRequestSchema);
