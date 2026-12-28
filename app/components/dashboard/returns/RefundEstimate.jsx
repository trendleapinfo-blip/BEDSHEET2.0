"use client";
import React from "react";
import { formatPaise, formatRupees } from "./returnUtils";
import { AlertCircle } from "lucide-react";

/**
 * RefundEstimate — Displays server-calculated refund breakdown.
 * Always labelled as an estimate — final amount requires admin approval.
 */
export default function RefundEstimate({ estimate, shippingResponsibility }) {
  if (!estimate) return null;

  return (
    <div style={{
      background: "rgba(5,212,181,0.12)",
      border: "1px solid rgba(3,32,38,0.12)",
      borderRadius: "8px",
      padding: "1rem",
      display: "flex",
      flexDirection: "column",
      gap: "0.75rem",
    }}>
      <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#64748B" }}>
        Refund Estimate
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
        {(estimate.breakdown || []).map((item, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
            <span style={{ color: "#182230" }}>
              {item.qty} × {formatPaise(item.unitPricePaise)}
              {item.lineDiscountDeductionPaise > 0 && (
                <span style={{ color: "#64748B", marginLeft: "0.25rem" }}>
                  (−{formatPaise(item.lineDiscountDeductionPaise)} discount)
                </span>
              )}
            </span>
            <span style={{ fontWeight: 600, color: "#182230" }}>{formatPaise(item.lineRefundPaise)}</span>
          </div>
        ))}
      </div>

      {shippingResponsibility === "CUSTOMER" && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", padding: "0.625rem", background: "rgba(180,83,9,0.07)", borderRadius: 6 }}>
          <AlertCircle size={15} style={{ color: "#B45309", flexShrink: 0, marginTop: 1 }} />
          <p style={{ margin: 0, fontSize: "0.8125rem", color: "#B45309", lineHeight: 1.5 }}>
            {estimate.shippingDeductionPaise > 0
              ? `Return shipping deduction: ${formatPaise(estimate.shippingDeductionPaise)}`
              : "Return shipping charges will be disclosed before the pickup is confirmed. No charges have been deducted from this estimate."}
          </p>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "0.5rem", borderTop: "1px solid rgba(3,32,38,0.1)" }}>
        <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: "#182230" }}>Estimated refund</span>
        <span style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#15803D" }}>
          {estimate.estimatedRefundRupees != null
            ? formatRupees(estimate.estimatedRefundRupees)
            : formatPaise(estimate.estimatedRefundPaise)}
        </span>
      </div>

      <p style={{ margin: 0, fontSize: "0.6875rem", color: "#64748B", fontStyle: "italic" }}>
        {estimate.note || "This is an estimate only. Final amount confirmed after admin review."}
        {estimate.requiresReconciliation && " ⚠ Coupon discount allocation requires reconciliation."}
      </p>
    </div>
  );
}
