/**
 * ReturnShipment — Reverse logistics record for D2C returns.
 *
 * Tracks the physical return of items from customer to warehouse.
 *
 * Phase 2 limitation: No shipping provider integration. This model
 * documents the data structure; actual pickup scheduling is manual
 * in Phase 2 and will be automated in Phase 4.
 *
 * Status lifecycle:
 *   SCHEDULED      (pickup scheduled — awaiting logistics agent)
 *     → ATTEMPTED  (pickup attempted but unsuccessful)
 *     → PICKED_UP  (physical handover confirmed)
 *   ATTEMPTED
 *     → SCHEDULED  (rescheduled)
 *   PICKED_UP
 *     → IN_TRANSIT
 *   IN_TRANSIT
 *     → DELIVERED  (arrived at warehouse — terminal success)
 *     → LOST       (terminal failure — triggers reconciliation)
 *   DELIVERED  — terminal
 *   LOST       — terminal
 *   CANCELLED  — terminal
 */

import mongoose from "mongoose";

export const SHIPMENT_STATUSES = Object.freeze([
  "SCHEDULED",
  "ATTEMPTED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "LOST",
  "CANCELLED",
]);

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

const ReturnShipmentSchema = new mongoose.Schema(
  {
    // ── Identifiers ────────────────────────────────────────────────────
    shipmentRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      // Format: CR-SHP-YYYY-NNNNNN
    },

    // ── Return reference (immutable) ───────────────────────────────────
    returnRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReturnRequest",
      required: true,
      immutable: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
    },
    userId: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // ── Pickup address snapshot ────────────────────────────────────────
    // Captured at shipment creation from Order.deliveryAddress — immutable
    pickupAddress: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    // ── Logistics operator ─────────────────────────────────────────────
    // Phase 2: manual only; Phase 4: integrate provider API
    logisticsOperator: {
      type: String,
      default: "MANUAL",
      trim: true,
    },
    // Provider-assigned tracking reference (AWB number, etc.)
    trackingRef: {
      type: String,
      default: null,
      trim: true,
    },
    // Provider-assigned pickup ID
    providerPickupId: {
      type: String,
      default: null,
      trim: true,
    },

    // ── Shipping responsibility and cost ───────────────────────────────
    shippingResponsibility: {
      type: String,
      enum: ["COMPANY", "CUSTOMER"],
      required: true,
    },
    // Approved shipping cost in integer paise (0 for COMPANY-paid)
    approvedShippingCostPaise: {
      type: Number,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "approvedShippingCostPaise must be an integer.",
      },
    },

    // ── Timestamps ─────────────────────────────────────────────────────
    scheduledPickupAt: { type: Date, default: null },
    pickedUpAt:        { type: Date, default: null },
    deliveredAt:       { type: Date, default: null },  // arrived at warehouse

    // ── Status ─────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: SHIPMENT_STATUSES,
      default: "SCHEDULED",
      required: true,
    },
    statusHistory: {
      type: [StatusHistoryEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

ReturnShipmentSchema.index(
  { returnRequestId: 1 },
  { unique: true, name: "shipment_by_return_unique" }
);
ReturnShipmentSchema.index(
  { orderId: 1 },
  { name: "shipment_by_order" }
);
ReturnShipmentSchema.index(
  { status: 1, createdAt: -1 },
  { name: "shipment_by_status" }
);

export default mongoose.models.ReturnShipment ||
  mongoose.model("ReturnShipment", ReturnShipmentSchema);
