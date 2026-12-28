"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  RotateCcw,
  Package,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

import StatusBadge from "./StatusBadge";
import StatusTimeline from "./StatusTimeline";
import ReturnRequestForm from "./ReturnRequestForm";
import CancellationForm from "./CancellationForm";

import {
  RETURN_STATUS_LABELS,
  CANCELLATION_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  RETURN_REASON_LABELS,
  formatDate,
  formatRupees,
  SIZE_LABELS,
  daysRemaining,
} from "./returnUtils";

const card = {
  background: "#FFFFFF",
  border: "1px solid #E2E8F0",
  borderRadius: 8,
  padding: "1.25rem",
  marginBottom: "0.75rem",
};

const textSm = {
  fontSize: "0.875rem",
  color: "#182230",
};

const textXs = {
  fontSize: "0.75rem",
  color: "#64748B",
};

const btnGhost = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.375rem",
  padding: "0.4375rem 0.875rem",
  background: "transparent",
  color: "#032026",
  border: "1px solid rgba(3,32,38,0.2)",
  borderRadius: 6,
  fontSize: "0.75rem",
  fontWeight: 600,
  cursor: "pointer",
};

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.375rem",
  padding: "0.4375rem 0.875rem",
  background: "#032026",
  color: "#FAF9F6",
  border: "none",
  borderRadius: 6,
  fontSize: "0.75rem",
  fontWeight: 600,
  cursor: "pointer",
};

function LoadingSpinner() {
  return (
    <div
      style={{
        padding: "2rem",
        textAlign: "center",
        color: "#64748B",
      }}
    >
      Loading…
    </div>
  );
}

function ErrorMsg({ message, onRetry }) {
  return (
    <div
      style={{
        padding: "1.25rem",
        background: "rgba(220,38,38,0.07)",
        borderRadius: 8,
      }}
    >
      <p style={{ margin: 0, ...textSm, color: "#DC2626" }}>
        {message}
      </p>

      {onRetry && (
        <button
          onClick={onRetry}
          style={{ ...btnGhost, marginTop: "0.75rem" }}
        >
          Try again
        </button>
      )}
    </div>
  );
}

function EmptyState({
  icon: Icon = RotateCcw,
  title,
  description,
}) {
  return (
    <div
      style={{
        padding: "2.5rem 1.25rem",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.75rem",
      }}
    >
      <Icon
        size={28}
        strokeWidth={1.4}
        style={{ color: "#CBD5E1" }}
      />

      <div>
        <p style={{ margin: 0, fontWeight: 600, ...textSm }}>
          {title}
        </p>

        {description && (
          <p style={{ margin: "0.25rem 0 0", ...textXs }}>
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function ReturnListItem({ req, onClick }) {
  return (
    <div
      style={{
        ...card,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "1rem",
      }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
      aria-label={`View return request ${req.returnRequestId}`}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontWeight: 600, ...textSm }}>
            {req.returnRequestId}
          </span>

          <span style={textXs}>
            · Order {req.orderRef}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginTop: "0.375rem",
            flexWrap: "wrap",
          }}
        >
          <StatusBadge
            status={req.status}
            label={RETURN_STATUS_LABELS[req.status]}
          />

          <span style={textXs}>
            {RETURN_REASON_LABELS[req.returnReason] ||
              req.returnReason}
          </span>
        </div>

        <p style={{ margin: "0.25rem 0 0", ...textXs }}>
          {formatDate(req.createdAt)}
        </p>
      </div>

      <ChevronRight
        size={16}
        style={{ color: "#CBD5E1", flexShrink: 0 }}
      />
    </div>
  );
}

export default function ReturnsTab() {
  const [view, setView] = useState("overview");

  const [eligibleOrders, setEligibleOrders] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [replacements, setReplacements] = useState([]);

  const [loadingEligible, setLoadingEligible] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const fetchEligible = useCallback(async () => {
    setLoadingEligible(true);
    setErrorMsg("");

    try {
      const r = await fetch("/api/user/returns/eligible");
      const d = await r.json();

      if (!r.ok) {
        throw new Error(
          d.error || "Could not load eligible orders."
        );
      }

      setEligibleOrders(d.orders || []);

    } catch (e) {
      setErrorMsg(e.message);
    } finally {
      setLoadingEligible(false);
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    setLoadingRequests(true);

    try {
      const [ret, can, ref, rep] = await Promise.all([
        fetch("/api/user/returns").then((r) => r.json()),
        fetch("/api/user/cancellations").then((r) => r.json()),
        fetch("/api/user/refunds").then((r) => r.json()),
        fetch("/api/user/replacements").then((r) => r.json()),
      ]);

      setReturnRequests(ret.requests || []);
      setCancellations(can.requests || []);
      setRefunds(ref.refunds || []);
      setReplacements(rep.replacements || []);

    } catch {
      // Non-fatal.
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchEligible();
    fetchRequests();
  }, [fetchEligible, fetchRequests]);

  // Return form
  if (view === "returnForm" && selectedOrder) {
    return (
      <div>
        <button
          style={{
            ...btnGhost,
            marginBottom: "1.25rem",
          }}
          onClick={() => {
            setView("eligibleOrders");
            setSelectedOrder(null);
          }}
        >
          <ArrowLeft size={14} /> Back
        </button>

        <ReturnRequestForm
          order={selectedOrder}
          onClose={() => {
            setView("overview");
            setSelectedOrder(null);
            fetchRequests();
          }}
          onSubmitted={() => {
            setView("overview");
            setSelectedOrder(null);
            fetchEligible();
            fetchRequests();
          }}
        />
      </div>
    );
  }

  // Cancellation form
  if (view === "cancelForm" && selectedOrder) {
    return (
      <div>
        <button
          style={{
            ...btnGhost,
            marginBottom: "1.25rem",
          }}
          onClick={() => {
            setView("eligibleOrders");
            setSelectedOrder(null);
          }}
        >
          <ArrowLeft size={14} /> Back
        </button>

        <CancellationForm
          order={selectedOrder}
          onClose={() => {
            setView("overview");
            setSelectedOrder(null);
            fetchRequests();
          }}
          onSubmitted={() => {
            setView("overview");
            setSelectedOrder(null);
            fetchEligible();
            fetchRequests();
          }}
        />
      </div>
    );
  }

  // Request details
  if (view === "returnDetail" && selectedRequest) {
    return (
      <div>
        <button
          style={{
            ...btnGhost,
            marginBottom: "1.25rem",
          }}
          onClick={() => {
            setView("overview");
            setSelectedRequest(null);
          }}
        >
          <ArrowLeft size={14} /> Back
        </button>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: "1.125rem",
                  fontWeight: 600,
                  color: "#182230",
                }}
              >
                {selectedRequest.returnRequestId ||
                  selectedRequest.cancellationRequestId}
              </h3>

              <StatusBadge
                status={selectedRequest.status}
                label={
                  RETURN_STATUS_LABELS[selectedRequest.status] ||
                  CANCELLATION_STATUS_LABELS[selectedRequest.status] ||
                  selectedRequest.status
                }
              />
            </div>

            <p style={{ margin: "0.25rem 0 0", ...textXs }}>
              Order {selectedRequest.orderRef}
            </p>
          </div>

          {selectedRequest.returnedItems?.length > 0 && (
            <div style={card}>
              <p
                style={{
                  margin: "0 0 0.5rem",
                  ...textXs,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Items
              </p>

              {selectedRequest.returnedItems.map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    ...textSm,
                    marginBottom: "0.25rem",
                  }}
                >
                  <span>
                    {item.productName} ·{" "}
                    {SIZE_LABELS[item.sizeId] || item.sizeId}
                  </span>

                  <span style={{ fontWeight: 600 }}>
                    × {item.requestedQty}
                  </span>
                </div>
              ))}
            </div>
          )}

          {selectedRequest.customerNotes && (
            <div style={card}>
              <p
                style={{
                  margin: "0 0 0.25rem",
                  ...textXs,
                  fontWeight: 700,
                }}
              >
                Your notes
              </p>

              <p style={{ margin: 0, ...textSm }}>
                {selectedRequest.customerNotes}
              </p>
            </div>
          )}

          {selectedRequest.statusHistory?.length > 0 && (
            <div style={card}>
              <p
                style={{
                  margin: "0 0 0.875rem",
                  ...textXs,
                  fontWeight: 700,
                }}
              >
                History
              </p>

              <StatusTimeline
                history={selectedRequest.statusHistory}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // Eligible orders
  if (view === "eligibleOrders") {
    return (
      <div>
        <button
          style={{
            ...btnGhost,
            marginBottom: "1.25rem",
          }}
          onClick={() => setView("overview")}
        >
          <ArrowLeft size={14} /> Back
        </button>

        <h3
          style={{
            margin: "0 0 1rem",
            fontSize: "1.0625rem",
            fontWeight: 600,
            color: "#182230",
          }}
        >
          Select an order
        </h3>

        {loadingEligible && <LoadingSpinner />}

        {errorMsg && (
          <ErrorMsg
            message={errorMsg}
            onRetry={fetchEligible}
          />
        )}

        {!loadingEligible &&
          eligibleOrders.length === 0 && (
            <EmptyState
              icon={Package}
              title="No eligible orders"
              description="Orders can be cancelled before dispatch or returned within 7 days of delivery, subject to eligibility."
            />
          )}

        {eligibleOrders.map((order) => {
          const days = daysRemaining(
            order.returnWindowExpiresAt
          );

          return (
            <div key={order.orderId} style={card}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "1rem",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <p
                    style={{
                      margin: 0,
                      fontWeight: 600,
                      ...textSm,
                    }}
                  >
                    {order.bundleOrderId}
                  </p>

                  <p
                    style={{
                      margin: "0.2rem 0 0",
                      ...textXs,
                    }}
                  >
                    {order.lineItems
                      ?.map(
                        (li) =>
                          `${li.productName} (${
                            SIZE_LABELS[li.sizeId] || li.sizeId
                          })`
                      )
                      .join(", ")}
                  </p>

                  {order.eligibility === "ELIGIBLE" &&
                    days != null && (
                      <p
                        style={{
                          margin: "0.3rem 0 0",
                          fontSize: "0.75rem",
                          color:
                            days <= 2
                              ? "#DC2626"
                              : "#2563EB",
                        }}
                      >
                        {days <= 0
                          ? "Window closed"
                          : `${days} day${
                              days !== 1 ? "s" : ""
                            } remaining`}
                      </p>
                    )}

                  {order.eligibility === "MANUAL_REVIEW" && (
                    <p
                      style={{
                        margin: "0.3rem 0 0",
                        ...textXs,
                        color: "#B45309",
                      }}
                    >
                      Delivery timestamp not recorded —
                      manual eligibility review required.
                    </p>
                  )}

                  {order.eligibility === "HAS_ACTIVE_REQUEST" && (
                    <p
                      style={{
                        margin: "0.3rem 0 0",
                        ...textXs,
                      }}
                    >
                      Active return request exists.
                    </p>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  {/* Return and replacement */}
                  {["ELIGIBLE", "MANUAL_REVIEW"].includes(
                    order.eligibility
                  ) && (
                    <button
                      type="button"
                      style={btnPrimary}
                      onClick={() => {
                        setSelectedOrder(order);
                        setView("returnForm");
                      }}
                    >
                      Return / Replace
                    </button>
                  )}

                  {/* Independent cancellation button */}
                  {order.canCancel === true && (
                    <button
                      type="button"
                      style={btnGhost}
                      onClick={() => {
                        setSelectedOrder(order);
                        setView("cancelForm");
                      }}
                    >
                      Cancel Order
                    </button>
                  )}

                  {order.canCancel !== true &&
                    order.eligibility === "NOT_DELIVERED" && (
                      <p
                        style={{
                          ...textXs,
                          margin: 0,
                        }}
                      >
                        {order.cancellationReason ||
                          "Returns are available after delivery."}
                      </p>
                    )}

                  {order.eligibility === "WINDOW_EXPIRED" && (
                    <p
                      style={{
                        ...textXs,
                        color: "#B45309",
                        margin: 0,
                      }}
                    >
                      Return window has expired.
                    </p>
                  )}

                  {order.eligibility === "PAYMENT_ISSUE" && (
                    <p
                      style={{
                        ...textXs,
                        color: "#B45309",
                        margin: 0,
                      }}
                    >
                      Please contact support for payment verification.
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Main overview
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1.5rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div>
          <p
            style={{
              margin: 0,
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#64748B",
            }}
          >
            AFTER YOUR ORDER
          </p>

          <h2
            style={{
              margin: "0.25rem 0 0",
              fontSize: "1.375rem",
              fontWeight: 600,
              color: "#182230",
            }}
          >
            Returns & Refunds
          </h2>

          <p style={{ margin: "0.25rem 0 0", ...textXs }}>
            Manage returns, cancellations and track refunds.
          </p>
        </div>

        <button
          style={btnPrimary}
          onClick={() => {
            fetchEligible();
            setView("eligibleOrders");
          }}
        >
          Start a return / cancellation <ArrowRight size={14} />
        </button>
      </div>

      {/* Statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "0.75rem",
        }}
      >
        {[
          {
            label: "Returns",
            value: returnRequests.length,
          },
          {
            label: "Cancellations",
            value: cancellations.length,
          },
          {
            label: "Refunds",
            value: refunds.length,
          },
          {
            label: "Replacements",
            value: replacements.length,
          },
        ].map(({ label, value }) => (
          <div
            key={label}
            style={{
              ...card,
              padding: "1rem",
              textAlign: "center",
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: "1.5rem",
                fontWeight: 700,
                color: "#182230",
              }}
            >
              {value}
            </p>

            <p style={{ margin: "0.25rem 0 0", ...textXs }}>
              {label}
            </p>
          </div>
        ))}
      </div>

      {/* Return requests */}
      <div>
        <p
          style={{
            margin: "0 0 0.75rem",
            fontWeight: 600,
            ...textSm,
          }}
        >
          Return & replacement requests
        </p>

        {loadingRequests && <LoadingSpinner />}

        {!loadingRequests &&
          returnRequests.length === 0 && (
            <EmptyState
              icon={RotateCcw}
              title="No return requests"
              description="Return requests will appear here."
            />
          )}

        {returnRequests.slice(0, 5).map((req) => (
          <ReturnListItem
            key={req.returnRequestId}
            req={req}
            onClick={() => {
              setSelectedRequest(req);
              setView("returnDetail");
            }}
          />
        ))}
      </div>

      {/* Cancellation requests */}
      {cancellations.length > 0 && (
        <div>
          <p
            style={{
              margin: "0 0 0.75rem",
              fontWeight: 600,
              ...textSm,
            }}
          >
            Cancellation requests
          </p>

          {cancellations.slice(0, 3).map((c) => (
            <div
              key={c.cancellationRequestId}
              style={{
                ...card,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <p
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    ...textSm,
                  }}
                >
                  {c.cancellationRequestId}
                </p>

                <p
                  style={{
                    margin: "0.2rem 0 0",
                    ...textXs,
                  }}
                >
                  Order {c.orderRef} ·{" "}
                  {formatDate(c.createdAt)}
                </p>
              </div>

              <StatusBadge
                status={c.status}
                label={CANCELLATION_STATUS_LABELS[c.status]}
              />
            </div>
          ))}
        </div>
      )}

      {/* Refunds */}
      {refunds.length > 0 && (
        <div>
          <p
            style={{
              margin: "0 0 0.75rem",
              fontWeight: 600,
              ...textSm,
            }}
          >
            Refunds
          </p>

          {refunds.slice(0, 3).map((r) => (
            <div
              key={r.refundRef}
              style={{
                ...card,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <div>
                <p
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    ...textSm,
                  }}
                >
                  {r.refundRef}
                </p>

                <p
                  style={{
                    margin: "0.2rem 0 0",
                    ...textXs,
                  }}
                >
                  Order {r.orderRef}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                {r.actualRefundedRupees != null && (
                  <span
                    style={{
                      fontWeight: 700,
                      ...textSm,
                      color: "#15803D",
                    }}
                  >
                    {formatRupees(r.actualRefundedRupees)}
                  </span>
                )}

                <StatusBadge
                  status={r.status}
                  label={REFUND_STATUS_LABELS[r.status]}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Replacements */}
      {replacements.length > 0 && (
        <div>
          <p
            style={{
              margin: "0 0 0.75rem",
              fontWeight: 600,
              ...textSm,
            }}
          >
            Replacements
          </p>

          {replacements.slice(0, 3).map((r) => (
            <div
              key={r.replacementRequestId}
              style={{
                ...card,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <p
                  style={{
                    margin: 0,
                    fontWeight: 600,
                    ...textSm,
                  }}
                >
                  {r.replacementRequestId}
                </p>

                <p
                  style={{
                    margin: "0.2rem 0 0",
                    ...textXs,
                  }}
                >
                  Order {r.orderRef}
                </p>

                {r.availabilityNote && (
                  <p
                    style={{
                      margin: "0.2rem 0 0",
                      ...textXs,
                      color: "#B45309",
                    }}
                  >
                    {r.availabilityNote}
                  </p>
                )}
              </div>

              <StatusBadge
                status={r.status}
                label={r.statusLabel}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}