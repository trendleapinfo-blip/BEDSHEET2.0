"use client";

/**
 * FabricInfo — Compact quality/fabric section
 * One photo + short headline + verified product facts.
 * Purpose: help customers understand the bedding product, not storytelling.
 */

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function FabricInfo() {
  return (
    <section
      aria-label="Product quality and fabric"
      style={{ background: "#032026", overflow: "hidden" }}
    >
      <div style={{
        maxWidth: 1280,
        marginInline: "auto",
        padding: "clamp(2.5rem,5vw,4.5rem) clamp(1.25rem,4.5vw,4.5rem)",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "clamp(2rem,4vw,4rem)",
        alignItems: "center",
      }}
      className="fabric-grid"
      >
        {/* Photo */}
        <div style={{ position: "relative", overflow: "hidden", background: "#04BCA0", aspectRatio: "4/3" }}>
          <img
            src="/material_touch.png"
            alt="Premium cotton bedsheet fabric detail"
            style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
            loading="lazy"
            decoding="async"
          />
        </div>

        {/* Text */}
        <div style={{ display: "flex", flexDirection: "column", gap: "clamp(1rem,2vw,1.75rem)" }}>
          <span style={{
            fontFamily: "'General Sans', sans-serif",
            fontSize: "0.6875rem",
            fontWeight: 700,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: "rgba(5,212,181,0.6)",
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
          }}>
            <span style={{ display: "inline-block", width: "1.5rem", height: "1px", background: "rgba(5,212,181,0.4)" }} />
            What's in the box
          </span>

          <h2 style={{
            fontFamily: "var(--font-instrument-serif,'Instrument Serif',Georgia,serif)",
            fontSize: "clamp(1.75rem,4vw,3rem)",
            fontWeight: 400,
            fontStyle: "italic",
            lineHeight: 1.1,
            color: "#FAF9F6",
            margin: 0,
            letterSpacing: "-0.02em",
          }}>
            Soft. Breathable.<br />
            <span style={{ color: "#05D4B5" }}>Wash after wash.</span>
          </h2>

          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {[
              "1 Fitted Bedsheet",
              "2 Coordinating Pillow Covers",
              "Machine washable cotton",
              "Available in 4 bed sizes",
            ].map((item) => (
              <li key={item} style={{
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.9375rem",
                color: "rgba(250,249,246,0.7)",
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
              }}>
                <span style={{
                  display: "inline-block", width: "0.3rem", height: "0.3rem",
                  borderRadius: "50%", background: "#05D4B5", flexShrink: 0,
                }} />
                {item}
              </li>
            ))}
          </ul>

          <Link
            href="/shop"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.875rem 1.75rem",
              background: "transparent",
              color: "#FAF9F6",
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.8125rem",
              fontWeight: 700,
              letterSpacing: "0.05em",
              textDecoration: "none",
              border: "2px solid rgba(250,249,246,0.25)",
              alignSelf: "flex-start",
              transition: "border-color 180ms ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(250,249,246,0.7)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(250,249,246,0.25)"; }}
          >
            Shop Bedding <ArrowRight size={14} strokeWidth={2} />
          </Link>
        </div>
      </div>

      <style>{`
        @media (max-width: 767px) {
          .fabric-grid { grid-template-columns: 1fr !important; }
          .fabric-grid > *:first-child { aspect-ratio: 16/9 !important; }
        }
      `}</style>
    </section>
  );
}
