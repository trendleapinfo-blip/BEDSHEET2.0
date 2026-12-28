"use client";

/**
 * Anime Edit — Chapter 01: Controlled Chaos
 * Oxblood background, asymmetric cinematic gallery, oversized Clash Display
 * Presents as "upcoming campaign" — honest about no product photography yet
 */
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ASSETS } from "./homepageAssets";
import s from "../../homepage.module.css";

export default function AnimeCampaignSection() {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const scrollToFooter = (e) => {
    e.preventDefault();
    const el = document.querySelector("footer");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "smooth" });
  };

  return (
    <section
      id="anime-edit"
      ref={sectionRef}
      className={s.animeSec}
      aria-label="The Anime Edit collection"
    >
      <div className={s.col}>

        {/* ── Chapter header ── */}
        <div className={s.animeChapterRow}>
          <span className={s.animeNum} aria-hidden="true">01</span>
          <div className={s.animeChapterMeta}>
            <div className={s.animeChapterLabel}>Chapter 01</div>
            <h2 className={s.animeH2}>
              The Anime<br />Edit
            </h2>
          </div>
        </div>

        {/* ── Asymmetric cinematic gallery ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.15fr 0.85fr",
            gridTemplateRows: "auto auto",
            gap: "clamp(0.5rem, 0.8vw, 0.875rem)",
            alignItems: "start",
          }}
        >
          {/* Primary tall frame */}
          <div
            style={{
              gridRow: "span 2",
              position: "relative",
              aspectRatio: "3 / 4",
              overflow: "hidden",
              background: "rgba(5,212,181,0.06)",
              opacity: visible ? 1 : 0,
              transform: visible ? "none" : "translateY(24px)",
              transition: "opacity 0.8s ease 0.1s, transform 0.8s ease 0.1s",
            }}
          >
            <img
              src={ASSETS.animeMain}
              alt="The Anime Edit — editorial campaign visual"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center top",
                transition: "transform 0.65s ease",
              }}
              loading="lazy"
              decoding="async"
              onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
            />
            {/* Campaign label */}
            <span
              style={{
                position: "absolute",
                top: "1rem",
                left: "1rem",
                zIndex: 2,
                fontFamily: "'General Sans', sans-serif",
                fontSize: "0.6rem",
                fontWeight: 700,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "#032026",
                background: "#05D4B5",
                padding: "0.25rem 0.625rem",
              }}
            >
              The Anime Edit
            </span>
          </div>

          {/* Secondary frame — offset top */}
          <div
            style={{
              position: "relative",
              aspectRatio: "1 / 1",
              overflow: "hidden",
              background: "rgba(5,212,181,0.06)",
              marginTop: "clamp(1.5rem, 4vw, 4rem)",
              opacity: visible ? 1 : 0,
              transform: visible ? "none" : "translateY(24px)",
              transition: "opacity 0.8s ease 0.22s, transform 0.8s ease 0.22s",
            }}
          >
            <img
              src={ASSETS.animeSecond}
              alt="Anime Edit campaign — lifestyle composition"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center 30%",
                transition: "transform 0.65s ease",
              }}
              loading="lazy"
              decoding="async"
              onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
            />
          </div>

          {/* Chapter numbering overlay — bottom-right of secondary column */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingRight: "0.5rem",
              opacity: visible ? 1 : 0,
              transition: "opacity 0.6s ease 0.4s",
            }}
            aria-hidden="true"
          >
            <span
              style={{
                fontFamily: "'Clash Display', sans-serif",
                fontWeight: 700,
                fontSize: "clamp(3rem, 7vw, 6rem)",
                letterSpacing: "-0.065em",
                color: "rgba(5,212,181,0.1)",
                lineHeight: 1,
                userSelect: "none",
              }}
            >
              2024
            </span>
          </div>
        </div>

        {/* ── Body copy + CTAs ── */}
        <div className={s.animeInfo}>
          <div>
            <p className={s.animeBody}>
              Bring the worlds you love into your space. The Anime Edit is
              printed premium bedding for people who live with intention —
              and sleep with personality.
            </p>
            {/* Campaign notice — honest framing */}
            <div className={s.animeNoticeWrap}>
              <span className={s.animeNoticeTitle}>Launching Soon</span>
              <p className={s.animeNoticeBody}>
                Character designs, pricing, and availability will be announced
                before launch. Register your interest to be first in line.
              </p>
            </div>
          </div>

          <div className={s.animeCtas}>
            <a
              href="#footer"
              className={s.btnPowder}
              onClick={scrollToFooter}
            >
              Notify Me
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </a>
            <Link href="/shop" className={s.btnTextLink}>
              See Classic Edit →
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}
