"use client";

/**
 * AnimePopup — Cinematic homepage popup for the Anime Edition campaign.
 * - Appears 3 seconds after page load.
 * - Shown once per browser session (sessionStorage key: cr_anime_popup_seen).
 * - Closes on button click, backdrop click, or Escape key.
 * - CTA navigates to /anime-edit.
 * - All styles are scoped inline — zero global style impact.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";

const SESSION_KEY = "cr_anime_popup_seen";

export default function AnimePopup() {
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Don't show if already seen this session
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(SESSION_KEY)) return;

    const timer = setTimeout(() => setVisible(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  function close() {
    setVisible(false);
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(SESSION_KEY, "1");
  }

  if (!mounted) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={close}
        aria-hidden="true"
        style={{
          position:   "fixed",
          inset:      0,
          zIndex:     1000,
          background: "rgba(0,0,0,0.75)",
          backdropFilter: "blur(3px)",
          opacity:    visible ? 1 : 0,
          transition: "opacity 400ms ease",
          pointerEvents: visible ? "auto" : "none",
        }}
      />

      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="The Anime Drop — Exclusive Edition"
        style={{
          position:   "fixed",
          top:        "50%",
          left:       "50%",
          transform:  `translate(-50%, -50%) scale(${visible ? 1 : 0.94})`,
          zIndex:     1001,
          width:      "min(92vw, 560px)",
          maxHeight:  "90dvh",
          overflow:   "hidden",
          background: "#171717",
          opacity:    visible ? 1 : 0,
          transition: "opacity 420ms ease, transform 420ms cubic-bezier(0.16,1,0.3,1)",
          pointerEvents: visible ? "auto" : "none",
          boxShadow:  "0 32px 80px rgba(0,0,0,0.6)",
        }}
      >
        {/* Close button */}
        <button
          onClick={close}
          aria-label="Close popup"
          style={{
            position:   "absolute",
            top:        "0.875rem",
            right:      "0.875rem",
            zIndex:     2,
            width:      32,
            height:     32,
            background: "rgba(255,255,255,0.1)",
            border:     "none",
            cursor:     "pointer",
            display:    "flex",
            alignItems: "center",
            justifyContent: "center",
            color:      "#EDE5D5",
            fontSize:   "1.25rem",
            lineHeight: 1,
            transition: "background 150ms",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(195,47,61,0.6)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; }}
        >
          ×
        </button>

        {/* Hero image */}
        <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", overflow: "hidden" }}>
          <img
            src="/banner_3.png"
            alt="Anime Edition bedding campaign"
            style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
            loading="eager"
            decoding="async"
          />
          {/* Gradient overlay */}
          <div style={{
            position:   "absolute",
            inset:      0,
            background: "linear-gradient(to bottom, transparent 40%, #171717 100%)",
          }} />

          {/* Crimson accent line */}
          <div style={{
            position:   "absolute",
            top:        0,
            left:       0,
            width:      "3px",
            height:     "100%",
            background: "#C32F3D",
          }} />

          {/* Edition badge */}
          <div style={{
            position:   "absolute",
            top:        "0.875rem",
            left:       "1rem",
            padding:    "0.2rem 0.6rem",
            background: "#C32F3D",
            color:      "#EDE5D5",
            fontFamily: "'General Sans', sans-serif",
            fontSize:   "0.5625rem",
            fontWeight: 800,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
          }}>
            Exclusive
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: "1.5rem 1.75rem 1.75rem" }}>
          {/* Heading */}
          <h2 style={{
            fontFamily:    "'Clash Display', sans-serif",
            fontSize:      "clamp(1.75rem, 6vw, 2.5rem)",
            fontWeight:    700,
            letterSpacing: "-0.04em",
            color:         "#EDE5D5",
            margin:        "0 0 0.5rem",
            lineHeight:    1,
          }}>
            THE{" "}
            <span style={{ color: "#C32F3D" }}>ANIME</span>
            {" "}DROP
          </h2>

          <p style={{
            fontFamily: "'General Sans', sans-serif",
            fontSize:   "0.9375rem",
            color:      "rgba(237,229,213,0.65)",
            margin:     "0 0 1.5rem",
            lineHeight: 1.5,
          }}>
            Your favourite worlds. Your personal space.
          </p>

          {/* CTA */}
          <Link
            href="/anime-edit"
            onClick={close}
            style={{
              display:        "inline-flex",
              alignItems:     "center",
              gap:            "0.5rem",
              padding:        "0.875rem 1.75rem",
              background:     "#C32F3D",
              color:          "#EDE5D5",
              fontFamily:     "'General Sans', sans-serif",
              fontSize:       "0.875rem",
              fontWeight:     700,
              letterSpacing:  "0.06em",
              textTransform:  "uppercase",
              textDecoration: "none",
              transition:     "background 180ms ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#a82535"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "#C32F3D"; }}
          >
            Explore the Anime Edition →
          </Link>
        </div>
      </div>
    </>
  );
}
