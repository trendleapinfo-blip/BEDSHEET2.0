/**
 * returnConstants.js — Shared, dependency-free constants for the D2C
 * return/refund/cancellation system.
 *
 * Import from here rather than from individual model files to prevent
 * circular imports and duplication between lib/ and models/.
 *
 * This module has zero imports — safe to use in both Next.js API routes
 * and standalone Node.js test runners.
 */

// ── PurchaseRefund statuses ──────────────────────────────────────────────────
export const PURCHASE_REFUND_STATUSES = Object.freeze([
  "PENDING_APPROVAL",
  "APPROVED",
  "RESERVED",
  "INITIATING",
  "PROCESSING",
  "PROCESSED",
  "FAILED",
  "RECONCILIATION_REQUIRED",
  "REJECTED",
]);

/** Statuses that hold a financial reservation against the captured amount */
export const ACTIVE_REFUND_STATUSES = Object.freeze(new Set([
  "PENDING_APPROVAL",
  "APPROVED",
  "RESERVED",
  "INITIATING",
  "PROCESSING",
  "RECONCILIATION_REQUIRED",
]));

/** Terminal states — no further transitions allowed */
export const TERMINAL_REFUND_STATUSES = Object.freeze(new Set([
  "PROCESSED",
  "FAILED",
  "REJECTED",
]));

// ── ReturnRequest statuses ───────────────────────────────────────────────────
export const RETURN_STATUSES = Object.freeze([
  "REQUESTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "RECEIVED",
  "INSPECTION_PENDING",
  "INSPECTION_PASSED",
  "INSPECTION_FAILED",
  "RESOLUTION_PENDING",
  "COMPLETED",
  "CLOSED",
]);

export const TERMINAL_RETURN_STATUSES = Object.freeze(new Set([
  "REJECTED",
  "COMPLETED",
  "CLOSED",
]));

/** Human-readable labels for each return status */
export const RETURN_STATUS_LABELS = Object.freeze({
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
});

// ── CancellationRequest statuses ─────────────────────────────────────────────
export const CANCELLATION_STATUSES = Object.freeze([
  "REQUESTED",
  "APPROVED",
  "REJECTED",
  "REFUND_INITIATED",
  "COMPLETED",
]);

// ── Return reasons ───────────────────────────────────────────────────────────
export const RETURN_REASONS = Object.freeze({
  DAMAGED_ON_ARRIVAL:   "DAMAGED_ON_ARRIVAL",
  DEFECTIVE_PRODUCT:    "DEFECTIVE_PRODUCT",
  WRONG_ITEM_DELIVERED: "WRONG_ITEM_DELIVERED",
  MISSING_ITEMS:        "MISSING_ITEMS",
  WRONG_SIZE_SELECTED:  "WRONG_SIZE_SELECTED",
  CHANGE_OF_MIND:       "CHANGE_OF_MIND",
  OTHER:                "OTHER",
});

/** Reasons where the company is responsible → free return pickup */
export const COMPANY_FAULT_REASONS = Object.freeze(new Set([
  RETURN_REASONS.DAMAGED_ON_ARRIVAL,
  RETURN_REASONS.DEFECTIVE_PRODUCT,
  RETURN_REASONS.WRONG_ITEM_DELIVERED,
  RETURN_REASONS.MISSING_ITEMS,
]));

/** Reasons that require UNOPENED condition */
export const CONDITION_RESTRICTED_REASONS = Object.freeze(new Set([
  RETURN_REASONS.CHANGE_OF_MIND,
  RETURN_REASONS.WRONG_SIZE_SELECTED,
]));

/** Human-readable labels for return reasons */
export const RETURN_REASON_LABELS = Object.freeze({
  DAMAGED_ON_ARRIVAL:   "Damaged product received",
  DEFECTIVE_PRODUCT:    "Manufacturing defect",
  WRONG_ITEM_DELIVERED: "Wrong product delivered by us",
  MISSING_ITEMS:        "Missing items in order",
  WRONG_SIZE_SELECTED:  "I ordered the wrong size",
  CHANGE_OF_MIND:       "Change of mind",
  OTHER:                "Other",
});

// ── Cancellation reasons ─────────────────────────────────────────────────────
export const CANCELLATION_REASONS = Object.freeze({
  CHANGED_MIND:        "CHANGED_MIND",
  ORDERED_BY_MISTAKE:  "ORDERED_BY_MISTAKE",
  FOUND_BETTER_PRICE:  "FOUND_BETTER_PRICE",
  DELIVERY_TOO_SLOW:   "DELIVERY_TOO_SLOW",
  OTHER:               "OTHER",
});

export const CANCELLATION_REASON_LABELS = Object.freeze({
  CHANGED_MIND:        "Changed my mind",
  ORDERED_BY_MISTAKE:  "Ordered by mistake",
  FOUND_BETTER_PRICE:  "Found a better price elsewhere",
  DELIVERY_TOO_SLOW:   "Delivery timeline too slow",
  OTHER:               "Other",
});

/** Human-readable labels for each cancellation status */
export const CANCELLATION_STATUS_LABELS = Object.freeze({
  REQUESTED:        "Request submitted",
  APPROVED:         "Approved",
  REJECTED:         "Not approved",
  REFUND_INITIATED: "Refund in progress",
  COMPLETED:        "Completed",
});

/** Human-readable labels for each PurchaseRefund status */
export const REFUND_STATUS_LABELS = Object.freeze({
  PENDING_APPROVAL:        "Awaiting approval",
  APPROVED:                "Approved",
  RESERVED:                "Processing",
  INITIATING:              "Initiating",
  PROCESSING:              "In progress",
  PROCESSED:               "Refunded",
  FAILED:                  "Failed",
  RECONCILIATION_REQUIRED: "Under review",
  REJECTED:                "Not approved",
});

// ── Policy ───────────────────────────────────────────────────────────────────
export const RETURN_POLICY_VERSION  = "1.0";
export const RETURN_WINDOW_DAYS     = 7;
export const RETURN_WINDOW_MS       = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
export const MAX_EVIDENCE_REFS      = 5;
export const MAX_EVIDENCE_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_EVIDENCE_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);
