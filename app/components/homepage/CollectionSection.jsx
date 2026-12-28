"use client";

/**
 * Classic Edit — Chapter 02: Quiet Luxury
 * Shoppable product cards (left) + lifestyle editorial photography (right)
 */
import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ASSETS } from "./homepageAssets";
import { DEMO_PRODUCTS } from "../shop/data/demoProducts";
import s from "../../homepage.module.css";

export default function CollectionSection() {
  const classicProducts = DEMO_PRODUCTS.filter(
    (p) => p.collection === "classic" && !p.isComingSoon
  ).slice(0, 3);

  return (
    <section
      id="classic-edit"
      className={s.classicSec}
      aria-label="The Classic Edit collection"
    >
      <div className={s.col}>

        {/* Section header */}
        <div className={s.classicHeader}>
          <div>
            <div className={s.classicChapterLabel}>Chapter 02</div>
            <h2 className={s.classicH2}>
              The Classic<br />Edit
            </h2>
            <p className={s.classicSubtitle} style={{ marginTop: "0.75rem" }}>
              Everyday comfort, beautifully reimagined.
            </p>
          </div>
          <Link href="/shop" className={s.classicViewAll}>
            View all <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        {/* Two-column: cards + lifestyle */}
        <div className={s.classicLayout}>

          {/* Product cards */}
          <div>
            <div className={s.classicCards}>
              {classicProducts.length > 0 ? (
                classicProducts.map((p) => (
                  <div key={p.id} className={s.classicCard} role="article">
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className={s.classicCardImg}
                      loading="lazy"
                    />
                    <div className={s.classicCardBody}>
                      <span className={s.classicCardLabel}>{p.collectionLabel}</span>
                      <span className={s.classicCardName}>{p.name}</span>
                      <span className={s.classicCardPrice}>
                        ₹{p.price.toLocaleString("en-IN")}
                        {p.mrp > p.price && (
                          <span style={{
                            fontWeight: 400,
                            fontSize: "0.8125rem",
                            textDecoration: "line-through",
                            opacity: 0.45,
                            marginLeft: "0.5rem"
                          }}>
                            ₹{p.mrp.toLocaleString("en-IN")}
                          </span>
                        )}
                      </span>
                      <span className={s.classicCardMeta}>Collection Preview</span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{
                  padding: "2.5rem",
                  textAlign: "center",
                  color: "rgba(3,32,38,0.4)",
                  fontFamily: "var(--font-sans)",
                  fontSize: "0.9375rem",
                  background: "#EDE5D8"
                }}>
                  Collection launching soon.
                </div>
              )}
            </div>

            <div className={s.classicCtaRow}>
              <Link href="/shop" className={s.btnPrimary}>
                Shop Classic Edit
                <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Lifestyle editorial photography */}
          <div className={s.classicLifestyleWrap}>
            <img
              src={ASSETS.classicLifestyle}
              alt="Classic Edit bedsheets styled in a serene, light-filled bedroom"
              className={s.classicLifestyleImg}
              loading="lazy"
              decoding="async"
            />
          </div>

        </div>
      </div>
    </section>
  );
}
