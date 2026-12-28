"use client";

/**
 * HeroSection — Creative Editorial Collage × Cinematic Fashion Campaign
 *
 * Composition:
 *   · Warm Cream canvas — no oversized wordmark
 *   · One dominant tall portrait photograph (left anchor, ~55% canvas width)
 *   · One offset square photograph layered over the dominant image (bottom-right overlap)
 *   · One narrow vertical strip photograph (far right column)
 *   · Italic serif headline floats in negative space (right of dominant image)
 *   · Small campaign label pinned to dominant image edge
 *   · Rotated collection year on left margin
 *   · Refined CTA below the floating copy
 *
 * Motion: staggered IntersectionObserver reveals + subtle parallax on scroll.
 * Reduced-motion: all animations disabled, elements visible immediately.
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ASSETS } from "./homepageAssets";
import s from "../../homepage.module.css";

/* ─── Timing constants ─────────────────────────────────────────────── */
const T = {
  imgMain:   "0.95s cubic-bezier(0.16, 1, 0.3, 1)",
  imgSquare: "0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.18s",
  imgStrip:  "0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.32s",
  copy:      "0.75s cubic-bezier(0.4, 0, 0.2, 1) 0.52s",
  cta:       "0.65s cubic-bezier(0.4, 0, 0.2, 1) 0.68s",
  label:     "0.6s cubic-bezier(0.4, 0, 0.2, 1) 0.78s",
};

export default function HeroSection() {
  const canvasRef   = useRef(null);
  const mainImgRef  = useRef(null);
  const [vis, setVis]     = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  /* Detect reduced-motion on mount */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  /* Entrance trigger — fires as soon as canvas enters viewport */
  useEffect(() => {
    if (prefersReducedMotion) { setVis(true); return; }
    const el = canvasRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVis(true); obs.disconnect(); } },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [prefersReducedMotion]);

  /* Subtle parallax on scroll — dominant image shifts slower than page */
  const handleScroll = useCallback(() => {
    if (prefersReducedMotion) return;
    setScrollY(window.scrollY);
  }, [prefersReducedMotion]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  /* Parallax offset: dominant image moves at 0.18× scroll speed */
  const parallaxMain   = prefersReducedMotion ? 0 : scrollY * 0.18;
  const parallaxStrip  = prefersReducedMotion ? 0 : scrollY * 0.10;

  /* Entrance transition helper */
  const enter = (transition, fromY = "28px", fromScale = 1) => ({
    opacity:    vis ? 1 : 0,
    transform:  vis ? "none" : `translateY(${fromY}) scale(${fromScale})`,
    transition: vis ? transition : "none",
  });

  return (
    <section
      aria-label="Homepage hero — ClosetRush bedding campaign"
      style={{ background: "#032026", overflow: "hidden" }}
    >
      {/* Navbar clearance */}
      <div style={{ height: 72 }} />

      {/* ── Canvas ───────────────────────────────────────────────────── */}
      <div
        ref={canvasRef}
        style={{
          maxWidth: 1280,
          marginInline: "auto",
          paddingInline: "clamp(1.25rem, 4.5vw, 4.5rem)",
          paddingTop:    "clamp(2rem, 4vw, 3.5rem)",
          paddingBottom: "clamp(2.5rem, 5vw, 4.5rem)",
        }}
      >
        {/*
          Desktop grid:
          [rotated-label] [dominant-photo] [type + strip-photo]
          Col sizes:       ~auto            ~1.15fr              ~0.85fr
        */}
        <div
          style={{
            display:             "grid",
            gridTemplateColumns: "28px 1.15fr 0.85fr",
            gridTemplateRows:    "1fr",
            gap:                 "clamp(1rem, 2vw, 2rem)",
            alignItems:          "stretch",
            minHeight:           "clamp(480px, 68vh, 820px)",
          }}
          data-hero-grid="true"
        >

          {/* ── Col 1: Rotated year/collection label ── */}
          <div
            style={{
              display:        "flex",
              alignItems:     "center",
              justifyContent: "center",
              ...enter(T.label, "0px"),
            }}
            aria-hidden="true"
          >
            <span
              style={{
                fontFamily:    "'General Sans', sans-serif",
                fontSize:      "0.5625rem",
                fontWeight:    700,
                letterSpacing: "0.26em",
                textTransform: "uppercase",
                color:         "rgba(250,249,246,0.45)",
                writingMode:   "vertical-rl",
                transform:     "rotate(180deg)",
                whiteSpace:    "nowrap",
                userSelect:    "none",
              }}
            >
              The ClosetRush Collection · 2025
            </span>
          </div>

          {/* ── Col 2: Dominant tall photograph ── */}
          <div
            style={{
              position:    "relative",
              overflow:    "hidden",
              background:  "#04BCA0",
              /* Clip this column so the overlapping square stays inside */
            }}
          >
            {/* Main image with parallax */}
            <div
              ref={mainImgRef}
              style={{
                position:   "absolute",
                inset:      "-8% 0",   /* slightly oversized for parallax room */
                overflow:   "hidden",
                ...enter(T.imgMain, "0px", 1.03),
              }}
            >
              <img
                src={ASSETS.heroCenter}
                alt="ClosetRush premium bedding — editorial lifestyle"
                style={{
                  display:        "block",
                  width:          "100%",
                  height:         "100%",
                  objectFit:      "cover",
                  objectPosition: "center 20%",
                  transform:      `translateY(${parallaxMain}px)`,
                  willChange:     "transform",
                  transition:     "transform 0.1s linear",
                }}
                loading="eager"
                decoding="async"
              />
            </div>

            {/* Campaign label — pinned to bottom-left of dominant image */}
            <div
              style={{
                position:  "absolute",
                bottom:    "clamp(0.875rem, 2vw, 1.5rem)",
                left:      "clamp(0.875rem, 2vw, 1.5rem)",
                zIndex:    4,
                display:   "flex",
                alignItems: "center",
                gap:        "0.5rem",
                ...enter(T.label, "8px"),
              }}
            >
              <span
                style={{
                  display:       "inline-block",
                  width:         "0.375rem",
                  height:        "0.375rem",
                  borderRadius:  "50%",
                  background:    "#FAF9F6",
                  flexShrink:    0,
                }}
              />
              <span
                style={{
                  fontFamily:    "'General Sans', sans-serif",
                  fontSize:      "0.5625rem",
                  fontWeight:    700,
                  letterSpacing: "0.22em",
                  textTransform: "uppercase",
                  color:         "rgba(250,249,246,0.75)",
                }}
              >
                Bedding · Premium Cotton
              </span>
            </div>

            {/* Square overlay photograph — bottom-right, overlaps dominant + right col */}
            <div
              style={{
                position:     "absolute",
                bottom:       "clamp(1.5rem, 3vw, 2.5rem)",
                right:        "clamp(-2rem, -4vw, -3.5rem)",   /* bleeds into right col */
                width:        "clamp(140px, 24%, 220px)",
                aspectRatio:  "1 / 1",
                overflow:     "hidden",
                background:   "#05D4B5",
                zIndex:       3,
                boxShadow:    "0 8px 32px rgba(3,32,38,0.18)",
                outline:      "3px solid #FAF9F6",
                ...enter(T.imgSquare, "20px"),
              }}
            >
              <img
                src={ASSETS.heroLeft}
                alt="Classic Edit bedding detail"
                style={{
                  display:        "block",
                  width:          "100%",
                  height:         "100%",
                  objectFit:      "cover",
                  objectPosition: "center center",
                  transition:     "transform 0.65s ease",
                }}
                loading="eager"
                decoding="async"
                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.06)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
              />
            </div>
          </div>

          {/* ── Col 3: Floating copy + narrow strip photograph ── */}
          <div
            style={{
              display:        "flex",
              flexDirection:  "column",
              justifyContent: "space-between",
              paddingLeft:    "clamp(0.75rem, 1.5vw, 1.5rem)",
              gap:            "clamp(1.5rem, 3vw, 2.5rem)",
            }}
          >
            {/* Editorial copy block */}
            <div
              style={{
                display:       "flex",
                flexDirection: "column",
                gap:           "clamp(1rem, 2vw, 1.75rem)",
                paddingTop:    "clamp(1rem, 2.5vw, 2.5rem)",
                ...enter(T.copy, "24px"),
              }}
            >
              {/* Issue / season marker */}
              <span
                style={{
                  fontFamily:    "'General Sans', sans-serif",
                  fontSize:      "0.5625rem",
                  fontWeight:    700,
                  letterSpacing: "0.26em",
                  textTransform: "uppercase",
                  color:         "#05D4B5",
                  display:       "flex",
                  alignItems:    "center",
                  gap:           "0.625rem",
                }}
              >
                <span style={{ display: "inline-block", width: "1.5rem", height: "1px", background: "rgba(250,249,246,0.3)" }} />
                Collection — 01
              </span>

              {/* Primary italic serif headline */}
              <h1
                style={{
                  fontFamily: "var(--font-instrument-serif, 'Instrument Serif', Georgia, serif)",
                  fontSize:      "clamp(1.875rem, 3.6vw, 3.25rem)",
                  fontWeight:    400,
                  fontStyle:     "italic",
                  lineHeight:    1.12,
                  letterSpacing: "-0.02em",
                  color:         "#FAF9F6",
                  margin:        0,
                  maxWidth:      "16ch",
                }}
              >
                "It's not my<br />
problem<br />
<span style={{ color: "#05D4B5" }}>anymore."</span>
</h1>
              {/* Supporting micro copy */}
              <p
                style={{
                  fontFamily: "'General Sans', sans-serif",
                  fontSize:   "clamp(0.8125rem, 1.1vw, 0.9375rem)",
                  lineHeight: 1.68,
                  color: "rgba(250,249,246,0.85)",
                  maxWidth:   "28ch",
                  margin:     0,
                }}
              >
                Premium bedding, made for the generation that refuses to settle.
              </p>
            </div>

            {/* CTA */}
            <div
              style={{
                display:       "flex",
                flexDirection: "column",
                gap:           "0.875rem",
                ...enter(T.cta, "16px"),
              }}
            >
              <Link
                href="/shop"
                style={{
                  display:        "inline-flex",
                  alignItems:     "center",
                  gap:            "0.5rem",
                  padding:        "0.875rem 1.75rem",
                  background:     "#05D4B5",
                  color:          "#032026",
                  fontFamily:     "'General Sans', sans-serif",
                  fontSize:       "0.8125rem",
                  fontWeight:     700,
                  letterSpacing:  "0.05em",
                  textDecoration: "none",
                  alignSelf:      "flex-start",
                  cursor:         "pointer",
                  transition:     "background 180ms ease, transform 150ms ease",
                  whiteSpace:     "nowrap",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#04BCA0";
                  e.currentTarget.style.transform  = "translateY(-1px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#05D4B5";
                  e.currentTarget.style.transform  = "none";
                }}
              >
                Shop the Drop
                <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
              </Link>

              {/* Scroll nudge — disappears when user scrolls */}
              <span
                style={{
                  fontFamily:    "'General Sans', sans-serif",
                  fontSize:      "0.625rem",
                  fontWeight:    600,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color:         "rgba(250,249,246,0.45)",
                  display:       "flex",
                  alignItems:    "center",
                  gap:           "0.5rem",
                  opacity:       scrollY > 40 ? 0 : 1,
                  transition:    "opacity 400ms ease",
                }}
                aria-hidden="true"
              >
                <span
                  style={{
                    display:       "inline-block",
                    width:         "1px",
                    height:        "1.5rem",
                    background:    "rgba(250,249,246,0.3)",
                    animation:     prefersReducedMotion ? "none" : "scrollPulse 2s ease-in-out infinite",
                  }}
                />
                Scroll
              </span>
            </div>

            {/* Narrow vertical strip photograph */}
            <div
              style={{
                position:    "relative",
                overflow:    "hidden",
                background:  "#05D4B5",
                borderRadius: 0,
                flex:        "1 1 0",
                minHeight:   "clamp(140px, 20vw, 260px)",
                maxHeight:   "clamp(200px, 28vw, 360px)",
                ...enter(T.imgStrip, "0px", 1.03),
              }}
            >
              <img
                src={ASSETS.heroRight}
                alt="Fabric detail — cotton weave close-up"
                style={{
                  position:       "absolute",
                  inset:          "-6% 0",
                  width:          "100%",
                  height:         "112%",
                  objectFit:      "cover",
                  objectPosition: "center center",
                  transform:      `translateY(${parallaxStrip}px)`,
                  willChange:     "transform",
                  transition:     "transform 0.1s linear",
                }}
                loading="eager"
                decoding="async"
              />
              {/* Subtle collection label */}
              <span
                style={{
                  position:      "absolute",
                  top:           "0.75rem",
                  left:          "0.75rem",
                  fontFamily:    "'General Sans', sans-serif",
                  fontSize:      "0.5rem",
                  fontWeight:    700,
                  letterSpacing: "0.22em",
                  textTransform: "uppercase",
                  color:         "rgba(3,32,38,0.6)",
                  background:    "rgba(5,212,181,0.75)",
                  backdropFilter: "blur(4px)",
                  padding:       "0.2rem 0.5rem",
                  zIndex:        2,
                }}
              >
                Classic Edit
              </span>
            </div>

          </div>
          {/* end col 3 */}
        </div>
        {/* end canvas grid */}

        {/* ── Thin bottom metadata row ── */}
        <div
          style={{
            marginTop:    "clamp(1rem, 2vw, 1.75rem)",
            paddingTop:   "1rem",
            borderTop:    "1px solid rgba(250,249,246,0.12)",
            display:      "flex",
            alignItems:   "center",
            justifyContent: "space-between",
            gap:          "1rem",
            flexWrap:     "wrap",
            opacity:       vis ? 1 : 0,
            transform:     vis ? "none" : "translateY(10px)",
            transition:    vis ? "opacity 0.6s ease 0.85s, transform 0.6s ease 0.85s" : "none",
          }}
        >
          <div
            style={{
              display:    "flex",
              alignItems: "center",
              gap:        "clamp(1.5rem, 3vw, 3rem)",
              flexWrap:   "wrap",
            }}
          >
            {[
              { n: "2", l: "Collections" },
              { n: "4+", l: "Bed sizes" },
              { n: "100%", l: "Cotton" },
            ].map(({ n, l }) => (
              <div key={l} style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
                <span
                  style={{
                    fontFamily: "'Clash Display', sans-serif",
                    fontSize:      "clamp(1rem, 1.8vw, 1.375rem)",
                    fontWeight:    700,
                    letterSpacing: "-0.03em",
                    color:         "#032026",
                    lineHeight:    1,
                  }}
                >
                  {n}
                </span>
                <span
                  style={{
                    fontFamily:    "'General Sans', sans-serif",
                    fontSize:      "0.6rem",
                    fontWeight:    600,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color:         "rgba(3,32,38,0.4)",
                    lineHeight:    1,
                  }}
                >
                  {l}
                </span>
              </div>
            ))}
          </div>

          {/* Right side: collection markers */}
          <div
            style={{
              display:    "flex",
              alignItems: "center",
              gap:        "0.75rem",
            }}
          >
              {["The Anime Edit", "The Classic Edit"].map((label, i) => (
                <span
                  key={label}
                  style={{
                    fontFamily:    "'General Sans', sans-serif",
                    fontSize:      "0.5625rem",
                    fontWeight:    700,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color:      i === 0 ? "#032026" : "#FAF9F6",
background: i === 0 ? "#05D4B5" : "transparent",
border:     i === 0 ? "none" : "1px solid rgba(250,249,246,0.35)",
                    padding:       "0.25rem 0.625rem",
                    whiteSpace:    "nowrap",
                  }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

      </div>

      {/* Keyframes — scroll pulse + mobile layout */}
      <style>{`
        @keyframes scrollPulse {
          0%, 100% { opacity: 0.25; transform: scaleY(1); }
          50%       { opacity: 0.7;  transform: scaleY(1.3); }
        }
        @media (max-width: 767px) {
          [data-hero-grid] {
            grid-template-columns: 1fr !important;
            grid-template-rows: auto !important;
            min-height: unset !important;
            gap: 1rem !important;
          }
          [data-hero-grid] > *:first-child { display: none !important; }
          [data-hero-grid] > *:last-child {
            padding-left: 0 !important;
          }
        }
        @media (max-width: 1023px) and (min-width: 768px) {
          [data-hero-grid] {
            grid-template-columns: 20px 1fr 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
