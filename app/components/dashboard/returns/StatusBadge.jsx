"use client";
import React from "react";
import { statusColor } from "./returnUtils";

/**
 * StatusBadge — Compact inline status indicator.
 * Uses CSS variables from the existing storefront/dashboard theme.
 */
export default function StatusBadge({ status, label }) {
  const color = statusColor(status);
  const style = {
    display:       "inline-flex",
    alignItems:    "center",
    gap:           "0.3rem",
    padding:       "0.2rem 0.6rem",
    borderRadius:  "4px",
    fontSize:      "0.6875rem",
    fontWeight:    600,
    letterSpacing: "0.03em",
    whiteSpace:    "nowrap",
    background: color === "success"  ? "rgba(21,128,61,0.1)"
              : color === "danger"   ? "rgba(220,38,38,0.1)"
              : color === "warning"  ? "rgba(180,83,9,0.1)"
              : color === "info"     ? "rgba(37,99,235,0.1)"
              : "rgba(100,116,139,0.1)",
    color:   color === "success"  ? "#15803D"
           : color === "danger"   ? "#DC2626"
           : color === "warning"  ? "#B45309"
           : color === "info"     ? "#2563EB"
           : "#64748B",
  };

  const dot = {
    width: "0.4rem", height: "0.4rem", borderRadius: "50%",
    background: "currentColor", flexShrink: 0,
  };

  return (
    <span style={style} aria-label={`Status: ${label || status}`}>
      <span style={dot} aria-hidden="true" />
      {label || status}
    </span>
  );
}
