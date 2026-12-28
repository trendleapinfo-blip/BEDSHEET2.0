"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import StatusBadge from "./StatusBadge";
import { CANCELLATION_REASON_LABELS, formatRupees } from "./returnUtils";

/**
 * CancellationForm — Pre-dispatch order cancellation confirmation.
 *
 * Props:
 *   order      — { orderId, bundleOrderId, totalAmountRupees, status, dispatchedAt }
 *   onClose    — dismiss handler
 *   onSubmitted — called on success
 */
export default function CancellationForm({ order, onClose, onSubmitted }) {
  const [reason, setReason]           = useState("");
  const [notes, setNotes]             = useState("");
  const [confirmed, setConfirmed]     = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [error, setError]             = useState("");
  const [created, setCreated]         = useState(null);

  const canSubmit = reason !== "" && confirmed && !submitting;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/user/cancellations", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          orderId:            order.orderId,
          cancellationReason: reason,
          customerNotes:      notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit the cancellation request.");
        return;
      }
      setCreated(data);
      onSubmitted?.(data);
    } catch {
      setError("A network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const baseCard = {
    background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: 8, padding: "1rem",
  };
  const btnPrimary = {
    display: "inline-flex", alignItems: "center", gap: "0.4rem",
    padding: "0.75rem 1.5rem", background: "#032026", color: "#FAF9F6",
    border: "none", borderRadius: 6, fontSize: "0.875rem", fontWeight: 600,
    cursor: "pointer",
  };
  const btnSecondary = {
    display: "inline-flex", alignItems: "center", gap: "0.4rem",
    padding: "0.75rem 1.25rem", background: "transparent", color: "#032026",
    border: "1px solid rgba(3,32,38,0.2)", borderRadius: 6,
    fontSize: "0.875rem", fontWeight: 600, cursor: "pointer",
  };

  if (created) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <CheckCircle2 size={28} style={{ color: "#15803D" }} />
          <div>
            <h3 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 600 }}>Cancellation request submitted</h3>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#64748B" }}>
              Reference: <strong>{created.cancellationRequestId}</strong>
            </p>
          </div>
        </div>
        <StatusBadge status={created.status} label={created.statusLabel} />
        <div style={{ ...baseCard, background: "#FAF9F6" }}>
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#182230", lineHeight: 1.65 }}>
            {created.message || "Your request is under review. The order will not be cancelled until confirmed."}
          </p>
          {created.refundEstimate && (
            <p style={{ margin: "0.5rem 0 0", fontSize: "0.875rem", color: "#182230" }}>
              Estimated refund: <strong>{formatRupees(created.refundEstimate.estimatedRefundRupees)}</strong>
              <span style={{ fontSize: "0.75rem", color: "#64748B", marginLeft: "0.375rem" }}>(estimate — subject to review)</span>
            </p>
          )}
        </div>
        <button style={btnPrimary} onClick={onClose}>Back to dashboard</button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "#182230" }}>Cancel order</h3>
        <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#64748B" }}>
          Order {order.bundleOrderId} · {formatRupees(order.totalAmountRupees)}
        </p>
      </div>

      <div style={{ ...baseCard, background: "rgba(180,83,9,0.07)", border: "1px solid rgba(180,83,9,0.2)" }}>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "#B45309", lineHeight: 1.65 }}>
          <strong>Important:</strong> This submits a cancellation <em>request</em>. Your order will not be cancelled immediately — it requires confirmation from our team. If the order is dispatched before the request is confirmed, it will be automatically declined.
        </p>
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748B", marginBottom: "0.5rem" }}>
          Reason for cancellation <span style={{ color: "#DC2626" }}>*</span>
        </label>
        {Object.entries(CANCELLATION_REASON_LABELS).map(([value, label]) => (
          <label key={value} style={{
            display: "flex", alignItems: "center", gap: "0.75rem",
            padding: "0.75rem 1rem", border: `1.5px solid ${reason === value ? "#032026" : "#E2E8F0"}`,
            borderRadius: 6, cursor: "pointer", marginBottom: "0.5rem",
          }}>
            <input
              type="radio"
              name="reason"
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
              style={{ accentColor: "#032026" }}
            />
            <span style={{ fontSize: "0.9375rem", color: "#182230" }}>{label}</span>
          </label>
        ))}
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#64748B", marginBottom: "0.375rem" }}>
          Additional notes (optional)
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
          placeholder="Any additional information…"
          style={{ width: "100%", padding: "0.625rem 0.875rem", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: "0.875rem", fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }}
        />
      </div>

      <label style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          style={{ width: 18, height: 18, flexShrink: 0, marginTop: 2, accentColor: "#032026" }}
        />
        <span style={{ fontSize: "0.875rem", color: "#182230", lineHeight: 1.5 }}>
          I understand this is a cancellation <em>request</em> and my order will only be cancelled after team review. No refund will be issued until the cancellation is confirmed.
        </span>
      </label>

      {error && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem", background: "rgba(220,38,38,0.08)", borderRadius: 6 }}>
          <AlertCircle size={16} style={{ color: "#DC2626", flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#DC2626" }}>{error}</p>
        </div>
      )}

      <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
        <button type="button" style={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="submit" style={{ ...btnPrimary, opacity: canSubmit ? 1 : 0.4 }} disabled={!canSubmit}>
          {submitting ? "Submitting…" : "Submit request"}
        </button>
      </div>
    </form>
  );
}
