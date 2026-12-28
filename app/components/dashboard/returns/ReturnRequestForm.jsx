"use client";

import React, { useState, useCallback } from "react";
import { ArrowLeft, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import StatusBadge   from "./StatusBadge";
import RefundEstimate from "./RefundEstimate";
import {
  RETURN_REASON_LABELS,
  CANCELLATION_REASON_LABELS,
  formatRupees,
  daysRemaining,
  formatDate,
  SIZE_LABELS,
  RETURN_STATUS_LABELS,
} from "./returnUtils";

/**
 * ReturnRequestForm — Multi-step return/replacement request form.
 *
 * Steps:
 *   1. Select items to return and quantities
 *   2. Choose reason + condition confirmation
 *   3. Choose resolution (refund/replacement)
 *   4. Review estimate + submit
 *   5. Confirmation
 *
 * Props:
 *   order         — eligible order object from /api/user/returns/eligible
 *   onClose       — called when form is dismissed
 *   onSubmitted   — called with the created request on success
 */
export default function ReturnRequestForm({ order, onClose, onSubmitted }) {
  const [step, setStep]           = useState(1);
  const [selectedItems, setSelectedItems] = useState({});
  const [conditions, setConditions]       = useState({});
  const [returnReason, setReturnReason]   = useState("");
  const [resolution, setResolution]       = useState("REFUND");
  const [customerNotes, setCustomerNotes] = useState("");
  const [estimate, setEstimate]           = useState(null);
  const [submitting, setSubmitting]       = useState(false);
  const [error, setError]                 = useState("");
  const [created, setCreated]             = useState(null);

  const companyFaultReasons = new Set([
    "DAMAGED_ON_ARRIVAL", "DEFECTIVE_PRODUCT",
    "WRONG_ITEM_DELIVERED", "MISSING_ITEMS",
  ]);
  const conditionRestricted = new Set(["CHANGE_OF_MIND", "WRONG_SIZE_SELECTED"]);

  const lineItems = order.lineItems || [];
  const days = daysRemaining(order.returnWindowExpiresAt);
  const windowUrgent = days != null && days <= 2;

  // ── Step 1: Item & quantity selection ─────────────────────────────────
  function toggleItem(lineItemId) {
    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[lineItemId] != null) {
        delete next[lineItemId];
      } else {
        const item = lineItems.find((li) => li.lineItemId === lineItemId);
        const maxQty = (item?.qty || 1) - (item?.previouslyReturnedQty || 0);
        next[lineItemId] = maxQty;
      }
      return next;
    });
  }

  function changeQty(lineItemId, delta) {
    setSelectedItems((prev) => {
      const item    = lineItems.find((li) => li.lineItemId === lineItemId);
      const maxQty  = (item?.qty || 1) - (item?.previouslyReturnedQty || 0);
      const current = prev[lineItemId] ?? 0;
      const next    = Math.min(maxQty, Math.max(1, current + delta));
      return { ...prev, [lineItemId]: next };
    });
  }

  const selectedLineItemIds = Object.keys(selectedItems);
  const canProceedStep1 = selectedLineItemIds.length > 0;

  // ── Step 2: Reason + condition ─────────────────────────────────────────
  const needsUnopened = conditionRestricted.has(returnReason);
  const isFreeReturn  = companyFaultReasons.has(returnReason);

  const allConditionsSet = selectedLineItemIds.every(
    (id) => !needsUnopened || conditions[id] === "UNOPENED"
  );

  const canProceedStep2 = returnReason !== "" && (!needsUnopened || allConditionsSet);

  // ── Step 3: Resolution ─────────────────────────────────────────────────
  const canProceedStep3 = resolution !== "";

  // ── Fetch estimate when reaching step 4 ───────────────────────────────
  const fetchEstimate = useCallback(async () => {
    setEstimate(null);
    if (resolution !== "REFUND") return;
    try {
      const res = await fetch("/api/user/returns", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          orderId:    order.orderId,
          returnedItems: selectedLineItemIds.map((id) => ({
            lineItemId:        id,
            requestedQty:      selectedItems[id],
            reportedCondition: conditions[id] || (needsUnopened ? "UNOPENED" : "USED_UNDAMAGED"),
          })),
          returnReason,
          preferredResolution: resolution,
          customerNotes: customerNotes || null,
          _estimateOnly: true, // flag to get estimate without submitting
        }),
      });
      const data = await res.json();
      if (data.refundEstimate) setEstimate(data.refundEstimate);
    } catch {
      // Non-fatal — estimate will not show
    }
  }, [order.orderId, selectedLineItemIds, selectedItems, conditions, returnReason, resolution, customerNotes, needsUnopened]);

  async function goToStep4() {
    await fetchEstimate();
    setStep(4);
  }

  // ── Submit ─────────────────────────────────────────────────────────────
  async function handleSubmit() {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/user/returns", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          orderId:    order.orderId,
          returnedItems: selectedLineItemIds.map((id) => ({
            lineItemId:        id,
            requestedQty:      selectedItems[id],
            reportedCondition: conditions[id] || (needsUnopened ? "UNOPENED" : "USED_UNDAMAGED"),
          })),
          returnReason,
          preferredResolution: resolution,
          customerNotes: customerNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit your request. Please try again.");
        return;
      }
      setCreated(data);
      setStep(5);
      onSubmitted?.(data);
    } catch {
      setError("A network error occurred. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const baseCard = {
    background: "#FFFFFF",
    border: "1px solid #E2E8F0",
    borderRadius: 8,
    padding: "1.25rem",
    marginBottom: "0.75rem",
  };

  const btnPrimary = {
    display: "inline-flex", alignItems: "center", gap: "0.4rem",
    padding: "0.75rem 1.5rem", background: "#032026", color: "#FAF9F6",
    border: "none", borderRadius: 6, fontSize: "0.875rem", fontWeight: 600,
    cursor: "pointer", transition: "opacity 180ms",
  };
  const btnSecondary = {
    display: "inline-flex", alignItems: "center", gap: "0.4rem",
    padding: "0.75rem 1.25rem", background: "transparent", color: "#032026",
    border: "1px solid rgba(3,32,38,0.2)", borderRadius: 6,
    fontSize: "0.875rem", fontWeight: 600, cursor: "pointer",
  };

  // ── Step 5: Confirmation ───────────────────────────────────────────────
  if (step === 5 && created) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <CheckCircle2 size={28} style={{ color: "#15803D", flexShrink: 0 }} />
          <div>
            <h3 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 600, color: "#182230" }}>
              Request submitted
            </h3>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#64748B" }}>
              Reference: <strong>{created.returnRequestId}</strong>
            </p>
          </div>
        </div>

        <StatusBadge status={created.status} label={RETURN_STATUS_LABELS[created.status]} />

        <div style={{ ...baseCard, background: "#FAF9F6" }}>
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#182230", lineHeight: 1.65 }}>
            {created.shippingNote || "Our team will review your request and be in touch."}
          </p>
          {created.requiresManualReview && (
            <p style={{ margin: "0.5rem 0 0", fontSize: "0.8125rem", color: "#B45309" }}>
              Your delivery timestamp was not recorded — our team will manually verify your eligibility.
            </p>
          )}
        </div>

        {created.refundEstimate && (
          <RefundEstimate
            estimate={created.refundEstimate}
            shippingResponsibility={created.shippingResponsibility || "CUSTOMER"}
          />
        )}

        <button style={btnPrimary} onClick={onClose}>
          Back to dashboard
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        {step > 1 && step < 5 && (
          <button
            style={{ ...btnSecondary, padding: "0.5rem 0.75rem" }}
            onClick={() => setStep((s) => s - 1)}
            aria-label="Previous step"
          >
            <ArrowLeft size={15} />
          </button>
        )}
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "#182230" }}>
            {step === 1 && "Select items to return"}
            {step === 2 && "Return reason"}
            {step === 3 && "Resolution preference"}
            {step === 4 && "Review and confirm"}
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "#64748B" }}>
            Order {order.bundleOrderId} · Step {step} of 4
          </p>
        </div>
      </div>

      {/* Return window urgency */}
      {days != null && (
        <div style={{
          display: "flex", alignItems: "center", gap: "0.5rem",
          padding: "0.625rem 0.875rem", borderRadius: 6,
          background: windowUrgent ? "rgba(220,38,38,0.08)" : "rgba(5,212,181,0.2)",
          border:  `1px solid ${windowUrgent ? "rgba(220,38,38,0.2)" : "rgba(3,32,38,0.1)"}`,
        }}>
          <AlertCircle size={15} style={{ color: windowUrgent ? "#DC2626" : "#2563EB", flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: "0.8125rem", color: windowUrgent ? "#DC2626" : "#2563EB" }}>
            {days <= 0
              ? "Return window has closed."
              : `Return window closes in ${days} day${days !== 1 ? "s" : ""} (${formatDate(order.returnWindowExpiresAt)}).`}
          </p>
        </div>
      )}

      {/* ── Step 1: Items ── */}
      {step === 1 && (
        <div>
          {lineItems.map((item) => {
            const maxQty     = item.qty - (item.previouslyReturnedQty || 0);
            const isSelected = selectedItems[item.lineItemId] != null;
            const qty        = selectedItems[item.lineItemId] || 1;
            if (maxQty <= 0) return null;
            return (
              <div key={item.lineItemId} style={{
                ...baseCard,
                border: `1.5px solid ${isSelected ? "#032026" : "#E2E8F0"}`,
                cursor: "pointer",
              }}
                onClick={() => toggleItem(item.lineItemId)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleItem(item.lineItemId)}
                    onClick={(e) => e.stopPropagation()}
                    style={{ width: 18, height: 18, flexShrink: 0, accentColor: "#032026" }}
                    aria-label={`Select ${item.productName}`}
                  />
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: "0.9375rem", color: "#182230" }}>
                      {item.productName}
                    </p>
                    <p style={{ margin: "0.2rem 0 0", fontSize: "0.75rem", color: "#64748B" }}>
                      {SIZE_LABELS[item.sizeId] || item.sizeId} · {formatRupees(item.unitPriceRupees)} each · {item.qty} ordered
                    </p>
                  </div>
                  {isSelected && maxQty > 1 && (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => changeQty(item.lineItemId, -1)}
                        disabled={qty <= 1}
                        style={{ width: 28, height: 28, border: "1px solid #E2E8F0", background: "#fff", cursor: qty > 1 ? "pointer" : "default", borderRadius: 4, fontWeight: 700, fontSize: "1rem" }}
                      >−</button>
                      <span style={{ minWidth: 20, textAlign: "center", fontSize: "0.875rem", fontWeight: 600 }}>{qty}</span>
                      <button
                        onClick={() => changeQty(item.lineItemId, 1)}
                        disabled={qty >= maxQty}
                        style={{ width: 28, height: 28, border: "1px solid #E2E8F0", background: "#fff", cursor: qty < maxQty ? "pointer" : "default", borderRadius: 4, fontWeight: 700, fontSize: "1rem" }}
                      >+</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
            <button
              style={{ ...btnPrimary, opacity: canProceedStep1 ? 1 : 0.4 }}
              disabled={!canProceedStep1}
              onClick={() => setStep(2)}
            >
              Continue <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ── Step 2: Reason ── */}
      {step === 2 && (
        <div>
          <p style={{ margin: "0 0 0.875rem", fontSize: "0.875rem", color: "#64748B" }}>
            Select the reason that best describes your return.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {Object.entries(RETURN_REASON_LABELS).map(([value, label]) => (
              <label key={value} style={{
                ...baseCard, cursor: "pointer", display: "flex", alignItems: "center", gap: "0.75rem",
                border: `1.5px solid ${returnReason === value ? "#032026" : "#E2E8F0"}`,
                padding: "0.875rem 1rem",
              }}>
                <input
                  type="radio"
                  name="returnReason"
                  value={value}
                  checked={returnReason === value}
                  onChange={() => setReturnReason(value)}
                  style={{ accentColor: "#032026" }}
                />
                <div>
                  <span style={{ fontSize: "0.9375rem", color: "#182230", fontWeight: returnReason === value ? 600 : 400 }}>
                    {label}
                  </span>
                  {companyFaultReasons.has(value) && (
                    <span style={{ display: "block", fontSize: "0.75rem", color: "#15803D", marginTop: 2 }}>
                      Free return pickup
                    </span>
                  )}
                  {conditionRestricted.has(value) && (
                    <span style={{ display: "block", fontSize: "0.75rem", color: "#B45309", marginTop: 2 }}>
                      Requires unused, unopened product in original packaging
                    </span>
                  )}
                </div>
              </label>
            ))}
          </div>

          {/* Condition confirmation for restricted reasons */}
          {needsUnopened && selectedLineItemIds.length > 0 && (
            <div style={{ marginTop: "1rem" }}>
              <p style={{ margin: "0 0 0.5rem", fontSize: "0.875rem", fontWeight: 600, color: "#182230" }}>
                Confirm condition
              </p>
              {selectedLineItemIds.map((id) => {
                const item = lineItems.find((li) => li.lineItemId === id);
                return (
                  <label key={id} style={{
                    display: "flex", alignItems: "center", gap: "0.75rem",
                    padding: "0.75rem 1rem", border: `1.5px solid ${conditions[id] === "UNOPENED" ? "#15803D" : "#E2E8F0"}`,
                    borderRadius: 6, cursor: "pointer", marginBottom: "0.5rem",
                  }}>
                    <input
                      type="checkbox"
                      checked={conditions[id] === "UNOPENED"}
                      onChange={(e) => setConditions((prev) => ({ ...prev, [id]: e.target.checked ? "UNOPENED" : "" }))}
                      style={{ accentColor: "#032026" }}
                    />
                    <span style={{ fontSize: "0.875rem", color: "#182230" }}>
                      {item?.productName} is unused, unopened and in original packaging
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div style={{ marginTop: "0.75rem" }}>
            <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#64748B", marginBottom: "0.375rem" }}>
              Additional notes (optional)
            </label>
            <textarea
              rows={3}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              maxLength={1000}
              placeholder="Describe the issue in more detail…"
              style={{ width: "100%", padding: "0.625rem 0.875rem", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: "0.875rem", fontFamily: "inherit", resize: "vertical", boxSizing: "border-box", outline: "none" }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.75rem" }}>
            <button
              style={{ ...btnPrimary, opacity: canProceedStep2 ? 1 : 0.4 }}
              disabled={!canProceedStep2}
              onClick={() => setStep(3)}
            >
              Continue <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Resolution ── */}
      {step === 3 && (
        <div>
          {["REFUND", "REPLACEMENT"].map((r) => (
            <label key={r} style={{
              ...baseCard, cursor: "pointer", display: "flex", alignItems: "flex-start", gap: "0.875rem",
              border: `1.5px solid ${resolution === r ? "#032026" : "#E2E8F0"}`,
            }}>
              <input
                type="radio"
                name="resolution"
                value={r}
                checked={resolution === r}
                onChange={() => setResolution(r)}
                style={{ accentColor: "#032026", marginTop: 2 }}
              />
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: "0.9375rem", color: "#182230" }}>
                  {r === "REFUND" ? "Refund to original payment method" : "Replacement item"}
                </p>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", color: "#64748B" }}>
                  {r === "REFUND"
                    ? "Refund will be processed via your original payment method after admin review."
                    : "We will send a replacement. Subject to stock availability — our team will confirm."}
                </p>
              </div>
            </label>
          ))}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
            <button style={btnPrimary} onClick={goToStep4}>
              Continue <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* ── Step 4: Review ── */}
      {step === 4 && (
        <div>
          <div style={baseCard}>
            <p style={{ margin: "0 0 0.5rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748B" }}>Items</p>
            {selectedLineItemIds.map((id) => {
              const item = lineItems.find((li) => li.lineItemId === id);
              return (
                <div key={id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem", marginBottom: "0.25rem" }}>
                  <span>{item?.productName} ({SIZE_LABELS[item?.sizeId] || item?.sizeId})</span>
                  <span style={{ fontWeight: 600 }}>× {selectedItems[id]}</span>
                </div>
              );
            })}
          </div>

          <div style={baseCard}>
            <p style={{ margin: "0 0 0.25rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748B" }}>Reason</p>
            <p style={{ margin: 0, fontSize: "0.9375rem", color: "#182230" }}>{RETURN_REASON_LABELS[returnReason]}</p>
          </div>

          <div style={baseCard}>
            <p style={{ margin: "0 0 0.25rem", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748B" }}>Resolution</p>
            <p style={{ margin: 0, fontSize: "0.9375rem", color: "#182230" }}>
              {resolution === "REFUND" ? "Refund to original payment method" : "Replacement item"}
            </p>
          </div>

          <div style={{ ...baseCard, background: isFreeReturn ? "rgba(21,128,61,0.08)" : "rgba(180,83,9,0.08)", border: `1px solid ${isFreeReturn ? "rgba(21,128,61,0.2)" : "rgba(180,83,9,0.2)"}` }}>
            <p style={{ margin: 0, fontSize: "0.8125rem", color: isFreeReturn ? "#15803D" : "#B45309" }}>
              {isFreeReturn
                ? "✓ Free return pickup — ClosetRush will arrange collection."
                : "Return shipping charges will be disclosed before the pickup is confirmed. Charges deducted from refund."}
            </p>
          </div>

          {estimate && (
            <RefundEstimate estimate={estimate} shippingResponsibility={isFreeReturn ? "COMPANY" : "CUSTOMER"} />
          )}

          {error && (
            <div style={{ padding: "0.75rem", background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 6 }}>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "#DC2626" }}>{error}</p>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.75rem" }}>
            <button
              style={{ ...btnPrimary, opacity: submitting ? 0.6 : 1 }}
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? "Submitting…" : "Submit return request"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
