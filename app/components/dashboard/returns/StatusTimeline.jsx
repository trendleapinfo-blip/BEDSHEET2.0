"use client";
import React from "react";
import { formatDate, statusColor, RETURN_STATUS_LABELS } from "./returnUtils";

/**
 * StatusTimeline — Vertical timeline of status history entries.
 * Used in return request detail view.
 */
export default function StatusTimeline({ history = [] }) {
  if (!history.length) {
    return <p style={{ fontSize: "0.875rem", color: "#64748B" }}>No history yet.</p>;
  }

  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 0 }}>
      {history.map((entry, i) => {
        const color = statusColor(entry.status);
        const dotColor = color === "success" ? "#15803D"
                       : color === "danger"  ? "#DC2626"
                       : color === "warning" ? "#B45309"
                       : color === "info"    ? "#2563EB"
                       : "#64748B";
        const isLast = i === history.length - 1;
        return (
          <li key={i} style={{ display: "flex", gap: "0.875rem", paddingBottom: isLast ? 0 : "1.25rem", position: "relative" }}>
            {/* Connector line */}
            {!isLast && (
              <div style={{
                position: "absolute",
                left: "0.375rem",
                top: "1.125rem",
                width: 1,
                bottom: 0,
                background: "rgba(3,32,38,0.1)",
              }} aria-hidden="true" />
            )}
            {/* Dot */}
            <div style={{
              width: "0.75rem", height: "0.75rem", borderRadius: "50%",
              background: dotColor, flexShrink: 0, marginTop: "0.2rem",
              border: "2px solid white",
              boxShadow: `0 0 0 1px ${dotColor}`,
              zIndex: 1,
            }} aria-hidden="true" />
            <div>
              <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: 500, color: "#182230" }}>
                {entry.label || RETURN_STATUS_LABELS[entry.status] || entry.status}
              </p>
              <p style={{ margin: "0.125rem 0 0", fontSize: "0.75rem", color: "#64748B" }}>
                {formatDate(entry.timestamp)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
