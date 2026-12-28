"use client";

/**
 * /anime-edit — Exclusive Anime Edition campaign page.
 *
 * Design: Premium Anime × Japanese Manga editorial
 * Palette: Black #171717 · Cream #EDE5D5 · Crimson #C32F3D
 *
 * Shopping: "Buy Now" links to /shop?open={productId}
 * which auto-opens the existing product detail overlay.
 * Uses actual product data from demoProducts.js — no fake prices.
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DEMO_PRODUCTS } from "../components/shop/data/demoProducts";

// Pull only anime products
const animeProducts = DEMO_PRODUCTS.filter((p) => p.collection === "anime");

// ── Colour tokens ────────────────────────────────────────────────────────────
const C = {
  black:   "#171717",
  cream:   "#EDE5D5",
  crimson: "#C32F3D",
  creamMuted: "rgba(237,229,213,0.55)",
  creamFaint: "rgba(237,229,213,0.1)",
  border:  "rgba(237,229,213,0.12)",
};

// ── Scroll-reveal hook ────────────────────────────────────────────────────────
function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVis(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, vis];
}

// ── Shared style helpers ──────────────────────────────────────────────────────
const revealStyle = (vis, delay = 0) => ({
  opacity:   vis ? 1 : 0,
  transform: vis ? "none" : "translateY(28px)",
  transition: `opacity 0.75s ease ${delay}s, transform 0.75s ease ${delay}s`,
});

const eyebrow = {
  fontFamily:    "'General Sans', sans-serif",
  fontSize:      "0.5625rem",
  fontWeight:    700,
  letterSpacing: "0.26em",
  textTransform: "uppercase",
  color:         C.crimson,
  display:       "flex",
  alignItems:    "center",
  gap:           "0.75rem",
  marginBottom:  "1rem",
};

const eyebrowLine = {
  display:    "inline-block",
  width:      "2rem",
  height:     "1px",
  background: C.crimson,
};

export default function AnimeEditPage() {
  // Hero parallax
  const heroRef = useRef(null);
  const [scrollY, setScrollY] = useState(0);
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const [manifestoRef, manifestoVis] = useReveal();
  const [productsRef,  productsVis]  = useReveal(0.1);
  const [qualityRef,   qualityVis]   = useReveal(0.12);
  const [ctaRef,       ctaVis]       = useReveal(0.2);

  return (
    <div style={{ background: C.black, color: C.cream, minHeight: "100vh", overflowX: "hidden" }}>

      {/* ── Back link ─────────────────────────────────────────────── */}
      <div style={{
        position:   "fixed",
        top:        "1rem",
        left:       "1.25rem",
        zIndex:     50,
        display:    "flex",
        alignItems: "center",
        gap:        "0.5rem",
      }}>
        <Link
          href="/"
          style={{
            fontFamily:    "'General Sans', sans-serif",
            fontSize:      "0.6875rem",
            fontWeight:    700,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color:         C.creamMuted,
            textDecoration: "none",
            display:       "flex",
            alignItems:    "center",
            gap:           "0.375rem",
            padding:       "0.4rem 0.75rem",
            background:    "rgba(23,23,23,0.8)",
            backdropFilter: "blur(6px)",
            border:        `1px solid ${C.border}`,
            transition:    "color 180ms ease",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.cream; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.creamMuted; }}
        >
          ← ClosetRush
        </Link>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          HERO — Cinematic full-screen
      ══════════════════════════════════════════════════════════════ */}
      <section
        ref={heroRef}
        style={{
          position:   "relative",
          width:      "100%",
          height:     "100dvh",
          minHeight:  "600px",
          overflow:   "hidden",
          display:    "flex",
          alignItems: "flex-end",
        }}
        aria-label="Anime Edition hero"
      >
        {/* Background image with subtle parallax */}
        <img
          src="/banner_3.png"
          alt="Anime Edition campaign"
          style={{
            position:       "absolute",
            inset:          "-8% 0",
            width:          "100%",
            height:         "116%",
            objectFit:      "cover",
            objectPosition: "center top",
            transform:      `translateY(${scrollY * 0.22}px)`,
            transition:     "transform 0.08s linear",
            willChange:     "transform",
          }}
          loading="eager"
          decoding="async"
        />

        {/* Gradient scrim */}
        <div style={{
          position:   "absolute",
          inset:      0,
          background: `linear-gradient(to bottom,
            rgba(23,23,23,0.15) 0%,
            rgba(23,23,23,0.0) 35%,
            rgba(23,23,23,0.7) 70%,
            ${C.black} 100%)`,
        }} />

        {/* Left crimson accent */}
        <div style={{
          position:   "absolute",
          top:        0,
          left:       0,
          width:      "3px",
          height:     "100%",
          background: C.crimson,
          zIndex:     2,
        }} aria-hidden="true" />

        {/* Edition stamp */}
        <div style={{
          position:      "absolute",
          top:           "5rem",
          right:         "clamp(1.25rem, 4vw, 4rem)",
          padding:       "0.4rem 0.875rem",
          border:        `1px solid ${C.crimson}`,
          fontFamily:    "'General Sans', sans-serif",
          fontSize:      "0.5625rem",
          fontWeight:    800,
          letterSpacing: "0.26em",
          textTransform: "uppercase",
          color:         C.crimson,
          writingMode:   "vertical-rl",
          transform:     "rotate(180deg)",
          userSelect:    "none",
        }} aria-hidden="true">
          Exclusive Edition
        </div>

        {/* Hero copy */}
        <div style={{
          position:     "relative",
          zIndex:       3,
          padding:      "0 clamp(1.25rem, 6vw, 6rem) clamp(3rem, 8vh, 6rem)",
          maxWidth:     "900px",
        }}>
          <div style={{ overflow: "hidden", lineHeight: 0.88, marginBottom: "1.25rem" }}>
            <h1 style={{
              fontFamily:    "'Clash Display', sans-serif",
              fontSize:      "clamp(3rem, 14vw, 11rem)",
              fontWeight:    700,
              letterSpacing: "-0.055em",
              textTransform: "uppercase",
              color:         C.cream,
              lineHeight:    0.88,
              margin:        0,
              animation:     "heroSlide 1s cubic-bezier(0.16,1,0.3,1) 0.1s both",
            }}>
              ANIME
            </h1>
            <h1 style={{
              fontFamily:    "'Clash Display', sans-serif",
              fontSize:      "clamp(3rem, 14vw, 11rem)",
              fontWeight:    700,
              letterSpacing: "-0.055em",
              textTransform: "uppercase",
              color:         C.crimson,
              lineHeight:    0.88,
              margin:        0,
              animation:     "heroSlide 1s cubic-bezier(0.16,1,0.3,1) 0.22s both",
            }}>
              EDITION
            </h1>
          </div>

          <p style={{
            fontFamily: "'General Sans', sans-serif",
            fontSize:   "clamp(0.9375rem, 2vw, 1.1875rem)",
            color:      C.creamMuted,
            maxWidth:   "44ch",
            lineHeight: 1.6,
            margin:     "0 0 2rem",
            animation:  "heroSlide 0.85s cubic-bezier(0.16,1,0.3,1) 0.4s both",
          }}>
            Your favourite worlds. Your personal space.<br />
            Premium bedding for people who live with intention.
          </p>

          <a
            href="#products"
            style={{
              display:        "inline-flex",
              alignItems:     "center",
              gap:            "0.5rem",
              padding:        "0.9375rem 2.25rem",
              background:     C.crimson,
              color:          C.cream,
              fontFamily:     "'General Sans', sans-serif",
              fontSize:       "0.875rem",
              fontWeight:     700,
              letterSpacing:  "0.06em",
              textTransform:  "uppercase",
              textDecoration: "none",
              transition:     "background 180ms ease, transform 150ms ease",
              animation:      "heroSlide 0.75s cubic-bezier(0.16,1,0.3,1) 0.56s both",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#a82535"; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = C.crimson; e.currentTarget.style.transform = "none"; }}
          >
            See the Collection ↓
          </a>
        </div>

        {/* Scroll indicator */}
        <div style={{
          position:   "absolute",
          bottom:     "2rem",
          right:      "clamp(1.25rem, 4vw, 4rem)",
          zIndex:     3,
          display:    "flex",
          flexDirection: "column",
          alignItems: "center",
          gap:        "0.5rem",
          animation:  "heroSlide 0.75s ease 0.9s both",
        }} aria-hidden="true">
          <div style={{
            width:      "1px",
            height:     "3rem",
            background: `linear-gradient(to bottom, ${C.crimson}, transparent)`,
            animation:  "scrollPulse 2s ease-in-out infinite",
          }} />
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          MANIFESTO — Japanese-inspired text panel
      ══════════════════════════════════════════════════════════════ */}
      <section
        ref={manifestoRef}
        style={{
          padding:    "clamp(5rem,12vw,10rem) clamp(1.25rem,6vw,6rem)",
          maxWidth:   1280,
          marginInline: "auto",
          display:    "grid",
          gridTemplateColumns: "1fr 1fr",
          gap:        "clamp(2rem,5vw,5rem)",
          alignItems: "center",
        }}
        aria-label="Brand manifesto"
      >
        {/* Left: asymmetric image panel */}
        <div style={{ position: "relative", ...revealStyle(manifestoVis, 0) }}>
          <div style={{
            position:    "relative",
            aspectRatio: "3/4",
            overflow:    "hidden",
            background:  "#0d0d0d",
          }}>
            <img
              src="/banner_4.png"
              alt="Anime Edition editorial"
              style={{
                display:        "block",
                width:          "100%",
                height:         "100%",
                objectFit:      "cover",
                objectPosition: "center top",
                transition:     "transform 0.65s ease",
              }}
              loading="lazy"
              onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
            />
            {/* Crimson corner accent */}
            <div style={{
              position:   "absolute",
              bottom:     0,
              right:      0,
              width:      "2.5rem",
              height:     "2.5rem",
              borderRight: `3px solid ${C.crimson}`,
              borderBottom: `3px solid ${C.crimson}`,
            }} aria-hidden="true" />
            <div style={{
              position:   "absolute",
              top:        0,
              left:       0,
              width:      "2.5rem",
              height:     "2.5rem",
              borderTop:  `3px solid ${C.crimson}`,
              borderLeft: `3px solid ${C.crimson}`,
            }} aria-hidden="true" />
          </div>
          {/* Offset second panel */}
          <div style={{
            position:   "absolute",
            bottom:     "-2rem",
            right:      "-1.5rem",
            width:      "55%",
            aspectRatio: "1/1",
            overflow:   "hidden",
            background: "#0d0d0d",
            border:     `2px solid ${C.black}`,
            boxShadow:  `0 0 0 2px ${C.black}, 0 0 0 4px ${C.crimson}`,
          }}>
            <img
              src="/cat_double.png"
              alt="Anime bedsheet product"
              style={{
                display:   "block",
                width:     "100%",
                height:    "100%",
                objectFit: "cover",
              }}
              loading="lazy"
            />
          </div>
        </div>

        {/* Right: text */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", ...revealStyle(manifestoVis, 0.18) }}>
          <div style={eyebrow}>
            <span style={eyebrowLine} />
            The Collection
          </div>
          <h2 style={{
            fontFamily:    "'Clash Display', sans-serif",
            fontSize:      "clamp(2rem, 5vw, 3.5rem)",
            fontWeight:    700,
            letterSpacing: "-0.04em",
            lineHeight:    1.0,
            color:         C.cream,
            margin:        0,
          }}>
            BRING YOUR<br />
            WORLD<br />
            <span style={{ color: C.crimson }}>HOME.</span>
          </h2>
          <p style={{
            fontFamily: "'General Sans', sans-serif",
            fontSize:   "1.0625rem",
            color:      C.creamMuted,
            lineHeight: 1.7,
            maxWidth:   "42ch",
            margin:     0,
          }}>
            Premium printed bedsheets made for people who refuse to settle.
            Every design is bold, intentional, and made to outlast trends.
          </p>
          <a
            href="#products"
            style={{
              display:        "inline-flex",
              alignItems:     "center",
              gap:            "0.5rem",
              fontFamily:     "'General Sans', sans-serif",
              fontSize:       "0.8125rem",
              fontWeight:     700,
              letterSpacing:  "0.1em",
              textTransform:  "uppercase",
              color:          C.crimson,
              textDecoration: "none",
              borderBottom:   `1px solid ${C.crimson}`,
              paddingBottom:  "0.1rem",
              alignSelf:      "flex-start",
              transition:     "opacity 180ms",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.7"; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
          >
            View all products →
          </a>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          PRODUCTS — Anime product showcase
      ══════════════════════════════════════════════════════════════ */}
      <section
        id="products"
        ref={productsRef}
        style={{
          padding:      "clamp(4rem,8vw,7rem) clamp(1.25rem,6vw,6rem)",
          borderTop:    `1px solid ${C.border}`,
          maxWidth:     1280,
          marginInline: "auto",
        }}
        aria-label="Anime Edition products"
      >
        <div style={{ marginBottom: "clamp(2.5rem,5vw,4rem)", ...revealStyle(productsVis) }}>
          <div style={eyebrow}>
            <span style={eyebrowLine} />
            The Drop
          </div>
          <h2 style={{
            fontFamily:    "'Clash Display', sans-serif",
            fontSize:      "clamp(1.75rem, 4vw, 3rem)",
            fontWeight:    700,
            letterSpacing: "-0.04em",
            color:         C.cream,
            margin:        0,
          }}>
            SHOP THE ANIME EDIT
          </h2>
        </div>

        {animeProducts.length === 0 ? (
          <p style={{ color: C.creamMuted, fontFamily: "'General Sans', sans-serif" }}>
            No anime products found.
          </p>
        ) : (
          <div style={{
            display:               "grid",
            gridTemplateColumns:   "repeat(auto-fill, minmax(260px, 1fr))",
            gap:                   "clamp(1rem,2vw,2rem)",
          }}>
            {animeProducts.map((product, i) => (
              <AnimeProductCard key={product.id} product={product} delay={i * 0.1} vis={productsVis} />
            ))}
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════
          QUALITY — Fabric section
      ══════════════════════════════════════════════════════════════ */}
      <section
        ref={qualityRef}
        style={{
          padding:    "clamp(4rem,8vw,7rem) clamp(1.25rem,6vw,6rem)",
          borderTop:  `1px solid ${C.border}`,
          background: "#0d0d0d",
          maxWidth:   1280,
          marginInline: "auto",
          display:    "grid",
          gridTemplateColumns: "1fr 1fr",
          gap:        "clamp(2rem,5vw,5rem)",
          alignItems: "center",
        }}
        aria-label="Product quality"
      >
        <div style={{ ...revealStyle(qualityVis, 0.1) }}>
          <div style={eyebrow}><span style={eyebrowLine} />Quality</div>
          <h2 style={{
            fontFamily:    "'General Sans', var(--font-instrument-serif, Georgia, serif)",
            fontStyle:     "italic",
            fontWeight:    400,
            fontSize:      "clamp(1.75rem, 4vw, 3rem)",
            letterSpacing: "-0.02em",
            color:         C.cream,
            margin:        "0 0 1.25rem",
            lineHeight:    1.1,
          }}>
            Soft. Bold.<br />
            <span style={{ color: C.crimson }}>Wash after wash.</span>
          </h2>
          <ul style={{
            listStyle:  "none",
            padding:    0,
            margin:     "0 0 1.5rem",
            display:    "flex",
            flexDirection: "column",
            gap:        "0.75rem",
          }}>
            {["1 Fitted Bedsheet", "2 Coordinating Pillow Covers", "Machine washable cotton", "Available in 4 bed sizes"].map((item) => (
              <li key={item} style={{
                fontFamily: "'General Sans', sans-serif",
                fontSize:   "0.9375rem",
                color:      C.creamMuted,
                display:    "flex",
                alignItems: "center",
                gap:        "0.75rem",
              }}>
                <span style={{ width: "0.3rem", height: "0.3rem", borderRadius: "50%", background: C.crimson, flexShrink: 0, display: "inline-block" }} />
                {item}
              </li>
            ))}
          </ul>
          <p style={{
            fontFamily: "'General Sans', sans-serif",
            fontSize:   "0.75rem",
            color:      `rgba(237,229,213,0.3)`,
            fontStyle:  "italic",
          }}>
            Full material specifications confirmed before dispatch.
          </p>
        </div>

        <div style={{ position: "relative", ...revealStyle(qualityVis, 0.25) }}>
          <div style={{
            aspectRatio: "4/3",
            overflow:    "hidden",
            background:  "#111",
          }}>
            <img
              src="/material_touch.png"
              alt="Premium cotton weave detail"
              style={{
                display:   "block",
                width:     "100%",
                height:    "100%",
                objectFit: "cover",
                transition: "transform 0.65s ease",
              }}
              loading="lazy"
              onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
            />
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          FINAL CTA
      ══════════════════════════════════════════════════════════════ */}
      <section
        ref={ctaRef}
        style={{
          padding:    "clamp(5rem,10vw,8rem) clamp(1.25rem,6vw,6rem)",
          textAlign:  "center",
          borderTop:  `1px solid ${C.border}`,
          ...revealStyle(ctaVis),
        }}
      >
        <h2 style={{
          fontFamily:    "'Clash Display', sans-serif",
          fontSize:      "clamp(2rem, 7vw, 5.5rem)",
          fontWeight:    700,
          letterSpacing: "-0.055em",
          textTransform: "uppercase",
          color:         C.cream,
          margin:        "0 0 0.5rem",
          lineHeight:    0.92,
        }}>
          YOUR BED.
        </h2>
        <h2 style={{
          fontFamily:    "'Clash Display', sans-serif",
          fontSize:      "clamp(2rem, 7vw, 5.5rem)",
          fontWeight:    700,
          letterSpacing: "-0.055em",
          textTransform: "uppercase",
          color:         C.crimson,
          margin:        "0 0 2rem",
          lineHeight:    0.92,
        }}>
          YOUR WORLD.
        </h2>
        <Link
          href="/shop?open=prod-anime-001"
          style={{
            display:        "inline-flex",
            alignItems:     "center",
            gap:            "0.5rem",
            padding:        "1rem 2.5rem",
            background:     C.crimson,
            color:          C.cream,
            fontFamily:     "'General Sans', sans-serif",
            fontSize:       "0.9375rem",
            fontWeight:     700,
            letterSpacing:  "0.06em",
            textTransform:  "uppercase",
            textDecoration: "none",
            transition:     "background 180ms ease, transform 150ms ease",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "#a82535"; e.currentTarget.style.transform = "translateY(-1px)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = C.crimson; e.currentTarget.style.transform = "none"; }}
        >
          Shop the Anime Edition →
        </Link>
        <p style={{
          marginTop:  "1.5rem",
          fontFamily: "'General Sans', sans-serif",
          fontSize:   "0.75rem",
          color:      `rgba(237,229,213,0.3)`,
        }}>
          <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>← Back to ClosetRush</Link>
        </p>
      </section>

      {/* Global keyframes for this page only */}
      <style>{`
        @keyframes heroSlide {
          from { opacity: 0; transform: translateY(32px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes scrollPulse {
          0%, 100% { opacity: 0.3; transform: scaleY(1); }
          50%       { opacity: 0.9; transform: scaleY(1.3); }
        }
        @media (max-width: 767px) {
          section[aria-label="Brand manifesto"],
          section[aria-label="Product quality"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

// ── Anime Product Card ────────────────────────────────────────────────────────
function AnimeProductCard({ product, delay, vis }) {
  const [hovered, setHovered] = useState(false);

  const isAvailable = product.available && !product.isComingSoon;

  return (
    <article
      style={{
        background:  "#0d0d0d",
        border:      `1px solid rgba(237,229,213,0.1)`,
        overflow:    "hidden",
        cursor:      "pointer",
        transition:  "border-color 240ms ease",
        ...{
          opacity:   vis ? 1 : 0,
          transform: vis ? "none" : "translateY(28px)",
          transition: `opacity 0.75s ease ${delay}s, transform 0.75s ease ${delay}s, border-color 240ms ease`,
        },
      }}
      onMouseEnter={(e) => {
        setHovered(true);
        e.currentTarget.style.borderColor = "rgba(195,47,61,0.5)";
      }}
      onMouseLeave={(e) => {
        setHovered(false);
        e.currentTarget.style.borderColor = "rgba(237,229,213,0.1)";
      }}
    >
      {/* Image */}
      <div style={{ position: "relative", aspectRatio: "4/5", overflow: "hidden", background: "#111" }}>
        <img
          src={product.images[0]}
          alt={product.name}
          style={{
            display:   "block",
            width:     "100%",
            height:    "100%",
            objectFit: "cover",
            transform: hovered ? "scale(1.04)" : "scale(1)",
            transition: "transform 0.55s ease",
          }}
          loading="lazy"
          decoding="async"
        />
        {product.images[1] && (
          <img
            src={product.images[1]}
            alt=""
            aria-hidden="true"
            style={{
              position:  "absolute",
              inset:     0,
              width:     "100%",
              height:    "100%",
              objectFit: "cover",
              opacity:   hovered ? 1 : 0,
              transition: "opacity 0.35s ease",
            }}
            loading="lazy"
          />
        )}

        {/* Badges */}
        {product.isComingSoon && (
          <span style={{
            position:      "absolute", top: "0.75rem", left: "0.75rem",
            background:    "rgba(23,23,23,0.9)", color: "rgba(237,229,213,0.7)",
            fontFamily:    "'General Sans', sans-serif", fontSize: "0.55rem",
            fontWeight:    800, letterSpacing: "0.18em", textTransform: "uppercase",
            padding:       "0.2rem 0.5rem",
          }}>Coming Soon</span>
        )}
        {product.isNew && !product.isComingSoon && (
          <span style={{
            position:   "absolute", top: "0.75rem", left: "0.75rem",
            background: "#C32F3D", color: "#EDE5D5",
            fontFamily: "'General Sans', sans-serif", fontSize: "0.55rem",
            fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase",
            padding:    "0.2rem 0.5rem",
          }}>New</span>
        )}

        {/* Hover CTA */}
        {isAvailable && (
          <Link
            href={`/shop?open=${product.id}`}
            style={{
              position:       "absolute",
              bottom:         0, left: 0, right: 0,
              padding:        "0.75rem",
              background:     "rgba(195,47,61,0.95)",
              color:          "#EDE5D5",
              fontFamily:     "'General Sans', sans-serif",
              fontSize:       "0.6875rem",
              fontWeight:     800,
              letterSpacing:  "0.1em",
              textTransform:  "uppercase",
              textAlign:      "center",
              textDecoration: "none",
              opacity:        hovered ? 1 : 0,
              transform:      hovered ? "translateY(0)" : "translateY(4px)",
              transition:     "opacity 0.22s ease, transform 0.22s ease",
              display:        "block",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            Buy Now
          </Link>
        )}
      </div>

      {/* Info */}
      <div style={{ padding: "1rem" }}>
        <p style={{
          fontFamily:    "'General Sans', sans-serif",
          fontSize:      "0.6rem",
          fontWeight:    800,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color:         "#C32F3D",
          margin:        "0 0 0.3rem",
        }}>
          {product.collectionLabel}
        </p>
        <p style={{
          fontFamily: "'General Sans', sans-serif",
          fontSize:   "1rem",
          fontWeight: 700,
          color:      "#EDE5D5",
          margin:     "0 0 0.4rem",
          lineHeight: 1.25,
        }}>
          {product.name}
        </p>
        <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
          {product.isComingSoon ? (
            <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.8125rem", color: "rgba(237,229,213,0.4)", fontStyle: "italic" }}>
              Available soon
            </span>
          ) : (
            <>
              <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "1rem", fontWeight: 800, color: "#EDE5D5" }}>
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.mrp > product.price && (
                <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.8125rem", color: "rgba(237,229,213,0.35)", textDecoration: "line-through" }}>
                  ₹{product.mrp.toLocaleString("en-IN")}
                </span>
              )}
            </>
          )}
        </div>

        {isAvailable && (
          <Link
            href={`/shop?open=${product.id}`}
            style={{
              display:        "inline-flex",
              marginTop:      "0.875rem",
              padding:        "0.625rem 1.25rem",
              background:     "transparent",
              color:          "#EDE5D5",
              border:         "1px solid rgba(237,229,213,0.25)",
              fontFamily:     "'General Sans', sans-serif",
              fontSize:       "0.75rem",
              fontWeight:     700,
              letterSpacing:  "0.06em",
              textTransform:  "uppercase",
              textDecoration: "none",
              transition:     "border-color 180ms ease, background 180ms ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "#C32F3D";
              e.currentTarget.style.background  = "rgba(195,47,61,0.08)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "rgba(237,229,213,0.25)";
              e.currentTarget.style.background  = "transparent";
            }}
          >
            Buy Now →
          </Link>
        )}
      </div>
    </article>
  );
}
