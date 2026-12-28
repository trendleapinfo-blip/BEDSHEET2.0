/**
 * returnUtils.js — Shared utilities for the Returns & Refunds dashboard UI.
 * No external dependencies — safe to import in both client and server components.
 */

export const RETURN_STATUS_LABELS = {
  REQUESTED:          "Request submitted",
  UNDER_REVIEW:       "Under review",
  APPROVED:           "Approved",
  REJECTED:           "Not approved",
  PICKUP_SCHEDULED:   "Pickup scheduled",
  PICKED_UP:          "Picked up",
  RECEIVED:           "Received at warehouse",
  INSPECTION_PENDING: "Inspection pending",
  INSPECTION_PASSED:  "Inspection passed",
  INSPECTION_FAILED:  "Inspection failed",
  RESOLUTION_PENDING: "Resolution in progress",
  COMPLETED:          "Completed",
  CLOSED:             "Closed",
};

export const CANCELLATION_STATUS_LABELS = {
  REQUESTED:        "Request submitted",
  APPROVED:         "Approved",
  REJECTED:         "Not approved",
  REFUND_INITIATED: "Refund in progress",
  COMPLETED:        "Completed",
};

export const REFUND_STATUS_LABELS = {
  PENDING_APPROVAL:        "Awaiting approval",
  APPROVED:                "Approved",
  RESERVED:                "Processing",
  INITIATING:              "Initiating",
  PROCESSING:              "In progress",
  PROCESSED:               "Refunded",
  FAILED:                  "Failed",
  RECONCILIATION_REQUIRED: "Under review",
  REJECTED:                "Not approved",
};

export const RETURN_REASON_LABELS = {
  DAMAGED_ON_ARRIVAL:   "Damaged product received",
  DEFECTIVE_PRODUCT:    "Manufacturing defect",
  WRONG_ITEM_DELIVERED: "Wrong product delivered",
  MISSING_ITEMS:        "Missing items",
  WRONG_SIZE_SELECTED:  "I ordered the wrong size",
  CHANGE_OF_MIND:       "Change of mind",
  OTHER:                "Other",
};

export const CANCELLATION_REASON_LABELS = {
  CHANGED_MIND:        "Changed my mind",
  ORDERED_BY_MISTAKE:  "Ordered by mistake",
  FOUND_BETTER_PRICE:  "Found a better price",
  DELIVERY_TOO_SLOW:   "Delivery too slow",
  OTHER:               "Other",
};

/** Returns a colour token name for a given return/refund status */
export function statusColor(status) {
  const green  = ["COMPLETED", "INSPECTION_PASSED", "PROCESSED", "DELIVERED"];
  const red    = ["REJECTED", "INSPECTION_FAILED", "FAILED"];
  const amber  = ["UNDER_REVIEW", "INSPECTION_PENDING", "RESOLUTION_PENDING", "RESERVED", "PROCESSING", "INITIATING", "RECONCILIATION_REQUIRED", "PENDING_APPROVAL", "APPROVED"];
  const blue   = ["PICKUP_SCHEDULED", "PICKED_UP", "RECEIVED", "REFUND_INITIATED", "DISPATCHED"];
  if (green.includes(status))  return "success";
  if (red.includes(status))    return "danger";
  if (amber.includes(status))  return "warning";
  if (blue.includes(status))   return "info";
  return "neutral";
}

/** Format paise as rupee string: 129900 → "₹1,299" */
export function formatPaise(paise) {
  if (paise == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

/** Format rupees directly */
export function formatRupees(rupees) {
  if (rupees == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(rupees);
}

/** Returns days remaining in return window (negative if expired) */
export function daysRemaining(returnWindowExpiresAt) {
  if (!returnWindowExpiresAt) return null;
  const ms = new Date(returnWindowExpiresAt).getTime() - Date.now();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

/** Format a date for display */
export function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export const SIZE_LABELS = { single: "Single", double: "Double", queen: "Queen", king: "King" };
