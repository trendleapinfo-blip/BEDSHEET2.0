"use client";

/**
 * The Details — Chapter 03: Fabric as Art
 * Warm Cream background (breaks up consecutive Oxblood sections)
 * ~60% macro photography mosaic, ~40% editorial text
 * Luxury textile campaign composition — asymmetric, Oxblood typography
 */
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ASSETS } from "./homepageAssets";
import s from "../../homepage.module.css";

export default function FabricSection() {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  /* Shared transition factory */
  const revealStyle = (delay = 0, axis = "Y", dist = "20px") => ({
    opacity: visible ? 1 : 0,
    transform: visible ? "none" : `translate${axis}(${dist})`,
    transition: `opacity 0.8s ease ${delay}s, transform 0.8s ease ${delay}s`,
  });

  return (
    <section
      id="the-details"
      ref={sectionRef}
      aria-label="Fabric and craftsmanship"
      style={{
        background: "#FAF9F6",
        paddingBlock: "clamp(5rem, 9vw, 9rem)",
        overflow: "hidden",
        borderTop: "1px solid rgba(3,32,38,0.08)",
      }}
    >
      <div className={s.col}>

        {/* Chapter label */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "clamp(2.5rem, 5vw, 4rem)", ...revealStyle(0) }}>
          <span style={{ display: "inline-block", width: "2rem", height: "1px", background: "rgba(3,32,38,0.3)" }} />
          <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(3,32,38,0.5)" }}>
            Chapter 03
          </span>
        </div>

        {/* Two-column grid */}
        <div className={s.detailsGrid}>
          {/* ── Image mosaic (~60%) ── */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.1fr 0.9fr",
              gridTemplateRows: "1fr 1fr",
              gap: "0.5rem",
              ...revealStyle(0.1, "X", "-20px"),
            }}
          >
            {/* Tall spanning image */}
            <div style={{ gridRow: "span 2", position: "relative", overflow: "hidden", background: "#04BCA0", aspectRatio: "2 / 3" }}>
              <img
                src={ASSETS.fabricTall}
                alt="Premium cotton weave macro"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", transition: "transform 0.7s ease" }}
                loading="lazy"
                decoding="async"
                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.05)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
              />
            </div>

            {/* Top-right square */}
            <div style={{ position: "relative", overflow: "hidden", background: "#05D4B5", aspectRatio: "1 / 1" }}>
              <img
                src={ASSETS.fabricSq1}
                alt="Fabric craftsmanship detail"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.7s ease" }}
                loading="lazy"
                decoding="async"
                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.05)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
              />
            </div>

            {/* Bottom-right square */}
            <div style={{ position: "relative", overflow: "hidden", background: "#05D4B5", aspectRatio: "1 / 1" }}>
              <img
                src={ASSETS.fabricSq2}
                alt="Bedsheet finishing detail"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.7s ease" }}
                loading="lazy"
                decoding="async"
                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.05)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
              />
            </div>
          </div>

          {/* ── Editorial text (~40%) ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "2rem", ...revealStyle(0.25, "X", "20px") }}>

            {/* Oversized expressive italic headline */}
            <h2 style={{
              fontFamily: "var(--font-instrument-serif, 'Instrument Serif', Georgia, serif)",
              fontSize: "clamp(2.5rem, 5.5vw, 4.5rem)",
              fontWeight: 400,
              fontStyle: "italic",
              lineHeight: 1.05,
              letterSpacing: "-0.025em",
              color: "#032026",
              margin: 0,
            }}>
              Comfort in<br />
              <span style={{ color: "#04BCA0" }}>every</span> detail.
            </h2>

            <p style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "1.0625rem",
              lineHeight: 1.72,
              color: "rgba(3,32,38,0.6)",
              maxWidth: "44ch",
              margin: 0,
            }}>
              From the moment you lie down to the last few minutes before
              you get up, your bed should feel like your favourite place.
              Every ClosetRush bedsheet is selected for how it feels —
              soft, breathable, and consistent wash after wash.
            </p>

            {/* What's included */}
            <div>
              <p style={{
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.6875rem",
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "rgba(3,32,38,0.4)",
                marginBottom: "1rem",
              }}>
                Each set includes
              </p>
              <ul style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "flex",
                flexDirection: "column",
                gap: "0.625rem",
                borderLeft: "2px solid rgba(3,32,38,0.12)",
                paddingLeft: "1.25rem",
              }}>
                {["1 Fitted Bedsheet", "2 Coordinating Pillow Covers", "Machine washable cotton"].map((item) => (
                  <li key={item} style={{
                    fontFamily: "'General Sans', sans-serif",
                    fontSize: "0.9375rem",
                    color: "rgba(3,32,38,0.7)",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}>
                    <span style={{
                      display: "inline-block", width: "0.3rem", height: "0.3rem",
                      borderRadius: "50%", background: "rgba(3,32,38,0.3)", flexShrink: 0,
                    }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <p style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.75rem",
              color: "rgba(3,32,38,0.35)",
              fontStyle: "italic",
              lineHeight: 1.6,
              margin: 0,
            }}>
              Full material specifications will be listed once product details are confirmed.
            </p>

            <Link
              href="/shop"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.9375rem 2rem",
                background: "#032026",
                color: "#FAF9F6",
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.875rem",
                fontWeight: 600,
                letterSpacing: "0.04em",
                textDecoration: "none",
                cursor: "pointer",
                whiteSpace: "nowrap",
                alignSelf: "flex-start",
                transition: "background 180ms ease, transform 160ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#021519";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#032026";
                e.currentTarget.style.transform = "none";
              }}
            >
              Explore the Collection
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
}
