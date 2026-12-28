/**
 * lineItemId.js — Stable, deterministic line item identifier generation.
 *
 * A lineItemId is a 16-character lowercase hex string derived from
 * SHA-256(productId + ":" + sizeId).
 *
 * Properties:
 *  · Deterministic: same inputs always produce the same ID.
 *  · Collision-resistant for realistic product/size combinations.
 *  · Human-readable length (16 chars) for display and debugging.
 *  · Does NOT include quantity — multiple units of the same SKU share one lineItemId.
 *
 * Usage:
 *   import { generateLineItemId } from "@/lib/lineItemId";
 *   const id = generateLineItemId("prod-classic-001", "queen"); // "a3f9c2b1d4e78f01"
 */

import { createHash } from "node:crypto";

/**
 * @param {string} productId — e.g. "prod-classic-001"
 * @param {string} sizeId    — e.g. "queen"
 * @returns {string} 16-character lowercase hex
 */
export function generateLineItemId(productId, sizeId) {
  if (typeof productId !== "string" || !productId) {
    throw new TypeError("productId must be a non-empty string.");
  }
  if (typeof sizeId !== "string" || !sizeId) {
    throw new TypeError("sizeId must be a non-empty string.");
  }
  return createHash("sha256")
    .update(`${productId}:${sizeId}`)
    .digest("hex")
    .slice(0, 16);
}
