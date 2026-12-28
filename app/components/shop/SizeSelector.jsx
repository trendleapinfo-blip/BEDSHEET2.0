"use client";
import React from "react";
import { BED_SIZES } from "./data/demoProducts";
import s from "./shop.module.css";

export default function SizeSelector({ product, selectedSize, onSelect, showError }) {
  const availableSizes = product.sizes || product.availableSizes || [];
  const available = BED_SIZES.filter((sz) => availableSizes.includes(sz.id));

  // Single size: show as a static label — no selection needed
  if (available.length === 1) {
    return (
      <div>
        <span className={s.sizeLabel}>Size</span>
        <div style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "0.4rem 1rem",
            background: "var(--s-forest, #032026)",
            color: "var(--s-ivory, #FAF9F6)",
            fontSize: "0.8125rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
          }}>
            {available[0].label}
          </span>
          <span style={{ fontSize: "0.75rem", color: "var(--s-muted)", fontStyle: "italic" }}>
            {available[0].dims}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <span className={s.sizeLabel}>Size</span>
      <div className={s.sizeGrid}>
        {available.map((sz) => (
          <button
            key={sz.id}
            className={[
              s.sizeBtn,
              selectedSize === sz.id ? s.sizeBtnActive : "",
              showError && !selectedSize ? s.sizeBtnError : "",
            ].join(" ")}
            onClick={() => onSelect(sz.id)}
            type="button"
            aria-pressed={selectedSize === sz.id}
          >
            {sz.label}
          </button>
        ))}
      </div>
      {showError && !selectedSize && (
        <p className={s.detailError} style={{ marginTop: "0.4rem" }}>Please select a size</p>
      )}
    </div>
  );
}
