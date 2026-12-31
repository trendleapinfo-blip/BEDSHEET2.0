"use client";

/**
 * HeroSection — Creative Editorial Collage × Cinematic Fashion Campaign
 *
 * Usability fixes applied:
 *   Issue 3  — Hero sub-labels raised from 9px to 13px desktop / 12px mobile
 *   Issue 7  — Removed excessive uppercase on campaign label; reduced letter-spacing
 *   Issue 12 — Collection markers use proper min-height 44px; aria-pressed labels;
 *               Classic Edit hidden (only Anime Edit is currently active)
 *   Issue 14 — SCROLL replaced with accessible anchor + ArrowDown icon
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import { ASSETS } from "./homepageAssets";
import s from "../../homepage.module.css";

const T = {
  imgMain:   "0.95s cubic-bezier(0.16, 1, 0.3, 1)",
  imgSquare: "0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.18s",
  imgStrip:  "0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.32s",
  copy:      "0.75s cubic-bezier(0.4, 0, 0.2, 1) 0.52s",
  cta:       "0.65s cubic-bezier(0.4, 0, 0.2, 1) 0.68s",
  label:     "0.6s cubic-bezier(0.4, 0, 0.2, 1) 0.78s",
};

export default function HeroSection() {
  const canvasRef  = useRef(null);
  const mainImgRef = useRef(null);
  const [vis, setVis]   = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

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

  const handleScroll = useCallback(() => {
    if (prefersReducedMotion) return;
    setScrollY(window.scrollY);
  }, [prefersReducedMotion]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const parallaxMain  = prefersReducedMotion ? 0 : scrollY * 0.18;
  const parallaxStrip = prefersReducedMotion ? 0 : scrollY * 0.10;

  const enter = (transition, fromY = "28px", fromScale = 1) => ({
    opacity:   vis ? 1 : 0,
    transform: vis ? "none" : `translateY(${fromY}) scale(${fromScale})`,
    transition: vis ? transition : "none",
  });

  return (
    <section
      aria-label="Homepage hero — ClosetRush bedding campaign"
      style={{ background: "#032026", overflow: "hidden" }}
    >
      <div style={{ height: 72 }} aria-hidden="true" />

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
          {/* Col 1: Rotated year label — decorative, aria-hidden */}
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              ...enter(T.label, "0px"),
            }}
            aria-hidden="true"
          >
            <span className={s.heroSidebarLabel}>
              The Arika Collection · 2027
            </span>
          </div>

          {/* Col 2: Dominant tall photograph */}
          <div style={{ position: "relative", overflow: "hidden", background: "#04BCA0" }}>
            <div
              ref={mainImgRef}
              style={{
                position: "absolute", inset: "-8% 0", overflow: "hidden",
                ...enter(T.imgMain, "0px", 1.03),
              }}
            >
              <img
                src={ASSETS.heroCenter}
                alt="ClosetRush premium bedding — editorial lifestyle"
                style={{
                  display: "block", width: "100%", height: "100%",
                  objectFit: "cover", objectPosition: "center 20%",
                  transform:  `translateY(${parallaxMain}px)`,
                  willChange: "transform",
                  transition: "transform 0.1s linear",
                }}
                loading="eager"
                decoding="async"
              />
            </div>

            {/* Campaign label — Issue 7: sentence case, Issue 3: 13px */}
            <div
              style={{
                position: "absolute",
                bottom:   "clamp(0.875rem, 2vw, 1.5rem)",
                left:     "clamp(0.875rem, 2vw, 1.5rem)",
                zIndex: 4,
                display: "flex", alignItems: "center", gap: "0.5rem",
                ...enter(T.label, "8px"),
              }}
            >
              <span style={{
                display: "inline-block", width: "0.375rem", height: "0.375rem",
                borderRadius: "50%", background: "#FAF9F6", flexShrink: 0,
              }} aria-hidden="true" />
              {/* Issue 7: "Bedding · Premium Cotton" → sentence case, reduced tracking */}
              {/* Issue: removed unverified "100% Cotton" claim from customer-facing copy */}
              <span className={s.heroCampaignLabel}>
                Bedding set with pillow covers
              </span>
            </div>

            {/* Square overlay photograph */}
            <div
              style={{
                position:    "absolute",
                bottom:      "clamp(1.5rem, 3vw, 2.5rem)",
                right:       "clamp(-2rem, -4vw, -3.5rem)",
                width:       "clamp(140px, 24%, 220px)",
                aspectRatio: "1 / 1",
                overflow:    "hidden",
                background:  "#05D4B5",
                zIndex: 3,
                boxShadow: "0 8px 32px rgba(3,32,38,0.18)",
                outline:   "3px solid #FAF9F6",
                ...enter(T.imgSquare, "20px"),
              }}
            >
              <img
                src="/products/Clasic 01 (1).png"
                alt="Classic bedding detail"
                style={{
                  display: "block", width: "100%", height: "100%",
                  objectFit: "cover", objectPosition: "center center",
                  transition: "transform 0.65s ease",
                }}
                loading="eager"
                decoding="async"
                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.06)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
              />
            </div>
          </div>

          {/* Col 3: Floating copy + strip photograph */}
          <div
            style={{
              display: "flex", flexDirection: "column",
              justifyContent: "space-between",
              paddingLeft: "clamp(0.75rem, 1.5vw, 1.5rem)",
              gap: "clamp(1.5rem, 3vw, 2.5rem)",
            }}
          >
            {/* Editorial copy block */}
            <div
              style={{
                display: "flex", flexDirection: "column",
                gap: "clamp(1rem, 2vw, 1.75rem)",
                paddingTop: "clamp(1rem, 2.5vw, 2.5rem)",
                ...enter(T.copy, "24px"),
              }}
            >
              {/* Issue 3: season marker — raised to 13px via CSS class */}
              <span className={s.heroSeasonMarker}>
                <span
                  style={{ display: "inline-block", width: "1.5rem", height: "1px", background: "rgba(250,249,246,0.3)" }}
                  aria-hidden="true"
                />
                {/* Collection — 01 */}
              </span>

              {/* Primary italic serif headline */}
              <h1
                style={{
                  fontFamily:    "var(--font-instrument-serif, 'Instrument Serif', Georgia, serif)",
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
                {`"It's not my`}<br />
                problem<br />
                <span style={{ color: "#05D4B5" }}>anymore."</span>
              </h1>

              {/* Issue 3: supporting copy raised from ~13px to clamp(13px,15px) */}
              <p
                style={{
                  fontFamily: "'General Sans', var(--font-sans, sans-serif)",
                  fontSize:   "clamp(0.8125rem, 1.1vw, 0.9375rem)",
                  lineHeight: 1.68,
                  color:      "rgba(250,249,246,0.85)",
                  maxWidth:   "28ch",
                  margin:     0,
                }}
              >
                Premium bedding, made for the generation that refuses to settle.
              </p>
            </div>

            {/* CTA block — Issue 2 & 13: consistent primary button */}
            <div
              style={{
                display: "flex", flexDirection: "column",
                gap: "0.875rem",
                ...enter(T.cta, "16px"),
              }}
            >
              {/* Issue 13: Shop the Drop uses shared .btnPrimary style */}
              <Link
                href="/shop"
                className={s.btnPrimary}
                style={{ alignSelf: "flex-start" }}
              >
                Shop the Drop
                <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
              </Link>

              {/* Issue 14: Accessible scroll indicator — anchor + ArrowDown */}
              <a
                href="#collection"
                className={s.scrollIndicator}
                style={{
                  opacity:    scrollY > 40 ? 0 : 1,
                  transition: "opacity 400ms ease, color 200ms ease",
                  pointerEvents: scrollY > 40 ? "none" : "auto",
                }}
                aria-label="Scroll to product collection"
              >
                <span
                  style={{
                    display:    "inline-block",
                    width:      "1px",
                    height:     "1.5rem",
                    background: "rgba(250,249,246,0.3)",
                    animation:  prefersReducedMotion ? "none" : "scrollPulse 2s ease-in-out infinite",
                  }}
                  aria-hidden="true"
                />
                <span>Scroll</span>
                <ArrowDown size={14} aria-hidden="true" />
              </a>
            </div>

            {/* Narrow vertical strip photograph */}
            <div
              style={{
                position:   "relative",
                overflow:   "hidden",
                background: "#05D4B5",
                flex:       "1 1 0",
                minHeight:  "clamp(140px, 20vw, 260px)",
                maxHeight:  "clamp(200px, 28vw, 360px)",
                ...enter(T.imgStrip, "0px", 1.03),
              }}
            >
              <img
                src="/products/gojo.png"
                alt="Fabric detail — close-up weave"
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
              {/* Issue 3: collection tag raised to 12px */}
              <Link
  href="/anime-edit"
  style={{
    position: "absolute",
    top: "0.75rem",
    left: "0.75rem",
    fontFamily: "'General Sans', sans-serif",
    fontSize: "0.75rem",
    fontWeight: 700,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    color: "rgba(3,32,38,0.75)",
    background: "rgba(5,212,181,0.85)",
    backdropFilter: "blur(4px)",
    padding: "0.25rem 0.625rem",
    zIndex: 2,
    textDecoration: "none",
    cursor: "pointer",
  }}
>
  Anime Edit
</Link>
</div>
          </div>
        </div>

        {/* Bottom metadata row */}
        <div
          style={{
            marginTop:  "clamp(1rem, 2vw, 1.75rem)",
            paddingTop: "1rem",
            borderTop:  "1px solid rgba(250,249,246,0.12)",
            display:    "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap:        "1rem",
            flexWrap:   "wrap",
            opacity:    vis ? 1 : 0,
            transform:  vis ? "none" : "translateY(10px)",
            transition: vis ? "opacity 0.6s ease 0.85s, transform 0.6s ease 0.85s" : "none",
          }}
        >
          {/* Stats */}
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(1.5rem, 3vw, 3rem)", flexWrap: "wrap" }}>
            {[
              // { n: "2", l: "Collections" },
              // { n: "4",  l: "Bed sizes" },
            ].map(({ n, l }) => (
              <div key={l} style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
                <span
                  style={{
                    fontFamily:    "'Clash Display', sans-serif",
                    fontSize:      "clamp(1rem, 1.8vw, 1.375rem)",
                    fontWeight:    700,
                    letterSpacing: "-0.03em",
                    color:         "#FAF9F6",
                    lineHeight:    1,
                  }}
                >
                  {n}
                </span>
                {/* Issue 3: stat label raised from 9.6px to 12px */}
                <span
                  style={{
                    fontFamily:    "'General Sans', sans-serif",
                    fontSize:      "0.75rem",   /* 12px — was 0.6rem/9.6px */
                    fontWeight:    600,
                    letterSpacing: "0.08em",    /* reduced from 0.14em */
                    textTransform: "uppercase",
                    color:         "rgba(250,249,246,0.5)",
                    lineHeight:    1,
                  }}
                >
                  {l}
                </span>
              </div>
            ))}
          </div>

          {/* Issue 12: Collection markers — only Anime Edit shown (Classic not yet active) */}
          {/* Using .heroCollectionBtn with aria-pressed for the active one */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
           <Link
  href="/anime-edit"
  style={{
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    padding: "12px 24px",
    border: "1px solid #05D4B5",
    borderRadius: "50px",
    background: "rgba(5,212,181,0.08)",
    color: "#05D4B5",
    fontFamily: "'General Sans', sans-serif",
    fontSize: "15px",
    fontWeight: 600,
    letterSpacing: "0.3px",
    textDecoration: "none",
    cursor: "pointer",
    transition: "all 0.3s ease",
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.background = "#05D4B5";
    e.currentTarget.style.color = "#032026";
    e.currentTarget.style.transform = "translateY(-2px)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.background = "rgba(5,212,181,0.08)";
    e.currentTarget.style.color = "#05D4B5";
    e.currentTarget.style.transform = "translateY(0)";
  }}
>
  The Anime Edit
  <span style={{ fontSize: "19px" }}>↗</span>
</Link>
          </div>
        </div>
      </div>

      {/* Keyframes + mobile layout */}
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
          [data-hero-grid] > *:last-child { padding-left: 0 !important; }
        }
        @media (max-width: 1023px) and (min-width: 768px) {
          [data-hero-grid] {
            grid-template-columns: 20px 1fr 1fr !important;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-hero-grid] * { transition: none !important; animation: none !important; }
        }
      `}</style>
    </section>
  );
}
