"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import s from "../../homepage.module.css";

export default function FabricInfo() {
  return (
    <section
      id="arika-exchange"
      aria-label="ARIKA Exchange Programme"
      style={{
        background: "#032026",
        overflow: "hidden",
      }}
    >
      <div
        className="fabric-grid"
        style={{
          maxWidth: 1280,
          marginInline: "auto",
          padding: "clamp(2.5rem,5vw,4.5rem) clamp(1.25rem,4.5vw,4.5rem)",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "clamp(2rem,4vw,4rem)",
          alignItems: "center",
        }}
      >
        {/* Left — Exchange Image */}
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            background: "#04BCA0",
            aspectRatio: "4/3",
          }}
        >
          <img
            src="/arika-exchange.png"
            alt="Exchange your old bedsheet for a new ARIKA design"
            className="arika-exchange-image"
            style={{
              display: "block",
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
            }}
            loading="lazy"
            decoding="async"
          />
        </div>

        {/* Right — Exchange Content */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "clamp(1rem,2vw,1.5rem)",
          }}
        >
          {/* Programme Label */}
          <span
            className={s.fabricLabel}
            style={{ color: "#05D4B5" }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-block",
                width: "1.5rem",
                height: "1px",
                background: "#05D4B5",
                flexShrink: 0,
              }}
            />
            THE ARIKA EXCHANGE PROGRAMME
          </span>

          {/* Heading */}
          <h2
            className={s.fabricHeading}
            style={{
              margin: 0,
              lineHeight: 1.15,
              color: "#FAF9F6",
              fontStyle: "italic",
            }}
          >
            One bedsheet out.
            <br />
            <span style={{ color: "#05D4B5" }}>
              A new vibe in!
            </span>
          </h2>

          {/* Description */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
              fontFamily: "'General Sans', sans-serif",
              fontSize: "clamp(0.9375rem,1.15vw,1.0625rem)",
              lineHeight: 1.7,
              color: "rgba(250,249,246,0.80)",
            }}
          >
            <p style={{ margin: 0 }}>
              Your room changes. Your mood changes. Your vibe changes.
              So why stick to the same bedsheet forever?
            </p>

            <p style={{ margin: 0 }}>
              With{" "}
              <strong
                style={{
                  color: "#FAF9F6",
                  fontWeight: 600,
                }}
              >
                ARIKA&apos;s Exchange Programme
              </strong>
              , you can exchange your previously purchased ARIKA
              bedsheet and get rewards towards your next purchase.
            </p>

            <p
              style={{
                margin: 0,
                color: "#05D4B5",
                fontWeight: 500,
                fontStyle: "italic",
              }}
            >
              Because there&apos;s always room for a new favourite!
            </p>
          </div>

          {/* Call to Action */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: "1rem",
            }}
          >
            <p
              style={{
                margin: 0,
                fontFamily: "'General Sans', sans-serif",
                fontSize: "1rem",
                fontWeight: 600,
                color: "#FAF9F6",
              }}
            >
              Ready to switch things up?
            </p>

            <Link
              href="/exchange"
              className={s.btnOutline}
              style={{
                alignSelf: "flex-start",
                textDecoration: "none",
                minHeight: "48px",
              }}
            >
              Exchange Your Bedsheet
              <ArrowRight
                size={16}
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>

      <style>{`
        #arika-exchange .arika-exchange-image {
          transition: transform 0.8s ease;
        }

        @media (hover: hover) {
          #arika-exchange .arika-exchange-image:hover {
            transform: scale(1.04);
          }
        }

        @media (max-width: 767px) {
          #arika-exchange .fabric-grid {
            grid-template-columns: 1fr !important;
            gap: 2rem !important;
          }

          #arika-exchange .fabric-grid > *:first-child {
            aspect-ratio: 16/10 !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          #arika-exchange .arika-exchange-image {
            transition: none;
            transform: none !important;
          }
        }
      `}</style>
    </section>
  );
}