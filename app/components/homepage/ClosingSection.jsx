"use client";

/**
 * Brand Manifesto — Signature visual moment
 * Oxblood background, oversized Clash Display, scroll-triggered reveal
 * "It's not my problem anymore."
 */
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import s from "../../homepage.module.css";

export default function ClosingSection() {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.18 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      id="manifesto"
      ref={sectionRef}
      aria-label="Brand manifesto"
      style={{
        background: "#032026",
        overflow: "hidden",
        position: "relative",
        paddingBlock: "clamp(5rem, 10vw, 10rem)",
      }}
    >
      {/* Subtle halftone texture */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(circle, rgba(5,212,181,0.04) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          pointerEvents: "none",
        }}
      />

      {/* Giant ghost chapter number */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "-0.1em",
          right: "-0.05em",
          fontFamily: "'Clash Display', sans-serif",
          fontWeight: 700,
          fontSize: "clamp(14rem, 40vw, 36rem)",
          lineHeight: 1,
          letterSpacing: "-0.065em",
          color: "rgba(5,212,181,0.03)",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        ∞
      </div>

      <div
        style={{
          maxWidth: 1280,
          marginInline: "auto",
          paddingInline: "clamp(1.25rem, 4.5vw, 4.5rem)",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* Chapter label */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "clamp(2.5rem, 5vw, 4rem)",
            opacity: visible ? 1 : 0,
            transform: visible ? "none" : "translateY(16px)",
            transition: "opacity 0.6s ease, transform 0.6s ease",
          }}
        >
          <span
            style={{
              display: "inline-block",
              width: "2rem",
              height: "1px",
              background: "rgba(5,212,181,0.4)",
            }}
          />
          <span
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#04BCA0",
            }}
          >
            Brand Manifesto
          </span>
        </div>

        {/* Oversized stacked type — each line clips and slides */}
        <div
          aria-label="It's not my problem anymore."
          style={{ marginBottom: "clamp(2rem, 4vw, 3.5rem)" }}
        >
          {["IT'S NOT", "MY PROBLEM", "ANYMORE."].map((line, i) => (
            <div
              key={line}
              style={{ overflow: "hidden", lineHeight: 0.88 }}
            >
              <span
                style={{
                  display: "block",
                  fontFamily: "'Clash Display', sans-serif",
                  fontWeight: 700,
                  fontSize: "clamp(3.5rem, 12vw, 11rem)",
                  letterSpacing: "-0.055em",
                  textTransform: "uppercase",
                  color: i === 1 ? "#05D4B5" : "#FAF9F6",
                  lineHeight: 0.9,
                  transform: visible ? "translateY(0)" : "translateY(110%)",
                  transition: `transform 0.85s cubic-bezier(0.16, 1, 0.3, 1) ${i * 0.12}s`,
                  willChange: "transform",
                }}
              >
                {line}
              </span>
            </div>
          ))}
        </div>

        {/* Supporting copy + CTA row */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "2.5rem",
            flexWrap: "wrap",
            opacity: visible ? 1 : 0,
            transform: visible ? "none" : "translateY(20px)",
            transition: "opacity 0.75s ease 0.42s, transform 0.75s ease 0.42s",
          }}
        >
          <p
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "clamp(1rem, 2.2vw, 1.3125rem)",
              lineHeight: 1.68,
              color: "rgba(250,249,246,0.55)",
              maxWidth: "46ch",
              fontStyle: "italic",
            }}
          >
            Your sleep is yours. Your bed is yours. Stop settling for whatever
            came with the room. ClosetRush exists because you deserve better —
            and you already knew that.
          </p>

          <div
            style={{
              display: "flex",
              gap: "0.875rem",
              alignItems: "center",
              flexWrap: "wrap",
              flexShrink: 0,
            }}
          >
            <Link
              href="/shop"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.9375rem 2rem",
                background: "#05D4B5",
                color: "#032026",
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.875rem",
                fontWeight: 700,
                letterSpacing: "0.04em",
                textDecoration: "none",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "background 180ms ease, transform 160ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#b8cfea";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#05D4B5";
                e.currentTarget.style.transform = "none";
              }}
            >
              Shop the Drop
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link
              href="/about"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.9375rem 1.75rem",
                background: "transparent",
                color: "#FAF9F6",
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.875rem",
                fontWeight: 600,
                letterSpacing: "0.04em",
                textDecoration: "none",
                border: "2px solid rgba(250,249,246,0.25)",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "border-color 180ms ease",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(250,249,246,0.75)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(250,249,246,0.25)"; }}
            >
              Our Story
            </Link>
          </div>
        </div>

        {/* Bottom rule with brand tagline */}
        <div
          style={{
            marginTop: "clamp(3rem, 6vw, 5rem)",
            paddingTop: "1.5rem",
            borderTop: "1px solid rgba(250,249,246,0.1)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
            opacity: visible ? 1 : 0,
            transition: "opacity 0.6s ease 0.7s",
          }}
        >
          <span
            style={{
              fontFamily: "'Clash Display', sans-serif",
              fontWeight: 700,
              fontSize: "clamp(0.875rem, 2vw, 1.125rem)",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "rgba(250,249,246,0.25)",
            }}
          >
            CLOSETRUSH
          </span>
          <span
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.75rem",
              color: "rgba(250,249,246,0.25)",
              letterSpacing: "0.08em",
            }}
          >
            Premium Bedding · Made for You
          </span>
        </div>
      </div>
    </section>
  );
}
