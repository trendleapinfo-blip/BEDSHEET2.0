"use client";

/**
 * BrandStrip — Scrolling announcement ticker
 *
 * Usability fixes:
 *   Issue 8  — Font size 14px desktop / 13px mobile, reduced letter-spacing,
 *              height 52px, pauses on hover/focus-within
 *   Issue 2  — Reduced-motion: renders only ONE static group instead of four,
 *              preventing visual duplication and horizontal overflow.
 *              Animation groups remain aria-hidden; SR text announced once.
 */

import React, { useState, useEffect } from "react";
import s from "../../homepage.module.css";

const SEGS = [
  "It's not my problem anymore",
  "Your bed. Your rules.",
  "Bedding without the boring",
  "Not made to blend in",
];

function Group({ hidden }) {
  return (
    <span className={s.stripGroup} aria-hidden={hidden ? "true" : undefined}>
      {SEGS.map((seg, i) => (
        <span key={i} className={s.stripSeg}>
          <span className={s.stripDot} aria-hidden="true" />
          {seg}
        </span>
      ))}
    </span>
  );
}

export default function BrandStrip() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return (
    <div
      className={s.strip}
      role="marquee"
      aria-label="Brand statements"
    >
      {reducedMotion ? (
        /* Reduced motion: single static group, no animation, no overflow */
        <div className={s.stripStatic} aria-hidden="true">
          <Group hidden />
        </div>
      ) : (
        /* Normal: four groups for seamless marquee loop, all aria-hidden */
        <div className={s.stripTrack} aria-hidden="true">
          <Group hidden /><Group hidden /><Group hidden /><Group hidden />
        </div>
      )}

      {/* Announced once by screen readers — not duplicated */}
      <span className="sr-only">
        It&apos;s not my problem anymore. Your bed. Your rules.
        Bedding without the boring. Not made to blend in.
      </span>
    </div>
  );
}
