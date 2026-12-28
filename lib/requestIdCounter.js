/**
 * requestIdCounter.js — Generates sequential human-readable request IDs.
 *
 * Uses the same InvoiceCounter pattern from lib/invoice.js.
 * Format: {prefix}-YYYY-NNNNNN
 *   e.g. CR-RET-2025-000001, CR-CXL-2025-000001
 *
 * Prefixes:
 *   CR-RET  ReturnRequest
 *   CR-CXL  CancellationRequest
 *   CR-REF  PurchaseRefund
 *   CR-RPL  ReplacementRequest
 *   CR-SHP  ReturnShipment
 */

import InvoiceCounter from "@/models/InvoiceCounter";

export async function nextRequestId(prefix, session) {
  if (!prefix || typeof prefix !== "string") {
    throw new TypeError("prefix must be a non-empty string");
  }
  const yyyy = new Date().getUTCFullYear();
  const key  = `${prefix}:${yyyy}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const counter = await InvoiceCounter.findOneAndUpdate(
        { key },
        { $inc: { sequence: 1 }, $setOnInsert: { key } },
        { new: true, upsert: true, setDefaultsOnInsert: true, session }
      );
      return `${prefix}-${yyyy}-${String(counter.sequence).padStart(6, "0")}`;
    } catch (err) {
      if (err?.code !== 11000 || attempt === 1) throw err;
    }
  }
}
