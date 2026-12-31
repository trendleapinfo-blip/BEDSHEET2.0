"use client";

/**
 * ProductCollection — Unified Shoppable Product Grid
 *
 * Usability fixes applied:
 *   Issue 2  — Consistent button styles via CSS module classes
 *   Issue 4  — Quick Shop always visible on touch; hover-revealed on desktop
 *              Coming Soon products show disabled Quick Shop (no purchase action)
 *   Issue 9  — "View All Products" in sentence case, uses .btnPrimary
 *   Issue 11 — Removed duplicate top "View All" link; heading is now left-aligned
 *   Issue 12 — Collection tabs use .collectionTab class (14px, 44px min-height)
 *   Issue 13 — All primary CTAs share .btnPrimary style
 */

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { storefrontTabs } from "@/lib/d2cTabs";
import { useShopping } from "../shop/ShoppingProvider";
import s from "../../homepage.module.css";

const EMPTY = [];

export default function ProductCollection() {
  const [selectedTab, setActiveTab] = useState("all");
  const { openProduct, openQuickShop, catalogueProducts, productsLoading } = useShopping();

  const sourceProducts = Array.isArray(catalogueProducts) ? catalogueProducts : EMPTY;
  const tabs = useMemo(() => storefrontTabs(sourceProducts, "All products"), [sourceProducts]);
  const activeTab = tabs.some(tab => tab.id === selectedTab) ? selectedTab : "all";

  const products = useMemo(() =>
    (activeTab === "all"
      ? sourceProducts
      : sourceProducts.filter((p) => p.collection === activeTab)
    ).filter((p) => !p.hideFromStorefront),
    [activeTab, sourceProducts]
  );

  return (
    <section
      id="collection"
      aria-label="Shop our collection"
      className={s.collectionSection}
      style={{ scrollMarginTop: "80px" }}
    >
      <div
        style={{
          maxWidth:       1280,
          marginInline:   "auto",
          padding:        "clamp(3rem,6vw,5rem) clamp(1.25rem,4.5vw,4.5rem)",
        }}
      >
        {/* Issue 11: header has heading only — no duplicate View All link */}
        <div className={s.collectionHeader}>
          <h2 className={s.collectionHeading}>
            Shop our collection
          </h2>
        </div>

        {/* Issue 12: Collection tabs — 14px, 44px min-height, keyboard accessible */}
        <div
          role="group"
          aria-label="Filter by collection"
          style={{
            display:     "flex",
            gap:         0,
            borderBottom: "1px solid rgba(3,32,38,0.12)",
            marginBottom: "clamp(1.5rem,3vw,2.5rem)",
            overflowX:   "auto",
            scrollbarWidth: "none",
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={tab.id === activeTab}
              className={s.collectionTab}
              style={{
                flexShrink: 0,
                fontWeight: tab.id === activeTab ? 800 : 600,
                color: tab.id === activeTab ? "#032026" : "rgba(13,21,24,0.5)",
                borderBottomColor: tab.id === activeTab ? "#05D4B5" : "transparent",
              }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Product grid */}
        {productsLoading ? (
          <p role="status">Loading products…</p>
        ) : products.length === 0 ? (
          <p
            style={{
              textAlign:  "center",
              color:      "rgba(3,32,38,0.4)",
              padding:    "3rem 0",
              fontFamily: "'General Sans', sans-serif",
              fontSize:   "0.9375rem",
            }}
          >
            No products in this collection yet.
          </p>
        ) : (
          <div
            style={{
              display:             "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap:                 "clamp(1rem,2vw,1.5rem)",
            }}
            className="product-grid"
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => openProduct(product)}
                onQuickShop={product.isComingSoon ? null : () => openQuickShop(product)}
              />
            ))}
          </div>
        )}

        {/* Issue 9 & 13: "View all products" in sentence case, .btnPrimary style */}
        <div style={{ marginTop: "clamp(2rem,4vw,3rem)", textAlign: "center" }}>
          <Link href="/shop" className={s.btnPrimary}>
            View all products
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <style>{`
        @media (min-width: 640px)  { .product-grid { grid-template-columns: repeat(3, 1fr) !important; } }
        @media (min-width: 1024px) { .product-grid { grid-template-columns: repeat(4, 1fr) !important; } }
      `}</style>
    </section>
  );
}

/* ── Product Card (Issue 4) ──────────────────────────────────────── */
function ProductCard({ product, onOpen, onQuickShop }) {
  const [hovered, setHovered] = useState(false);
  const isComingSoon = product.isComingSoon;
  const canBuy = !isComingSoon && product.available === true &&
    Number.isFinite(product.price) && product.price > 0;
  const isAnime      = product.collection === "anime";

  return (
    <article
      className={hovered ? `${s.productCard} ${s.productCardHover}` : s.productCard}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={canBuy ? onOpen : undefined}
      onKeyDown={e => {
        if (canBuy && e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpen();
        }
      }}
      tabIndex={canBuy ? 0 : undefined}
      role={canBuy ? "button" : undefined}
      aria-label={canBuy ? `View ${product.name}` : undefined}
    >
      {/* Image container */}
      <div
        style={{
          position:    "relative",
          width:       "100%",
          aspectRatio: "4/5",
          overflow:    "hidden",
          background:  "#E8E6E0",
        }}
      >
        <img
          src={product.images[0]}
          alt={product.name}
          style={{
            position:       "absolute",
            inset:          0,
            width:          "100%",
            height:         "100%",
            objectFit:      "cover",
            opacity:        hovered && product.images[1] ? 0 : 1,
            transform:      hovered ? "scale(1.04)" : "scale(1)",
            transition:     "transform 0.5s ease, opacity 0.3s ease",
          }}
          loading="lazy"
          decoding="async"
        />
        {product.images[1] && (
          <img
            src={product.images[1]}
            alt={`${product.name} alternate view`}
            style={{
              position:   "absolute",
              inset:      0,
              width:      "100%",
              height:     "100%",
              objectFit:  "cover",
              opacity:    hovered ? 1 : 0,
              transition: "opacity 0.3s ease",
            }}
            loading="lazy"
            decoding="async"
          />
        )}

        {/* Badges */}
        {isComingSoon && (
          <span
            style={{
              position:      "absolute",
              top:           "0.75rem",
              left:          "0.75rem",
              zIndex:        2,
              background: "#032026",
              color: "#05D4B5",
              border: "1px solid #05D4B5",
              fontSize:      "0.6875rem",
              fontWeight:    800,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              padding:       "0.25rem 0.625rem",
            }}
          >
            Coming Soon
          </span>
        )}
        {product.isNew && !isComingSoon && (
          <span
            style={{
              position:      "absolute",
              top:           "0.75rem",
              left:          "0.75rem",
              zIndex:        2,
              background:    "#05D4B5",
              color:         "#032026",
              fontSize:      "0.6875rem",
              fontWeight:    800,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              padding:       "0.25rem 0.625rem",
            }}
          >
            New
          </span>
        )}

        {/* Issue 4: Quick Shop button
            - Always visible on touch (via @media hover:none in CSS)
            - Hover-revealed on desktop
            - Disabled / non-interactive for Coming Soon products
            - type="button" to prevent form submission
            - onClick stops propagation so card click doesn't also fire */}
        {!canBuy ? (
          /* An unavailable item has no purchase action. */
          <div
            aria-hidden="true"
            style={{
              position:        "absolute",
              bottom:          0,
              left:            0,
              right:           0,
              zIndex:          3,
              minHeight:       "44px",
              padding:         "0.75rem 1rem",
              background: "#032026",
              color: "#05D4B5",
              fontSize:        "0.75rem",
              fontWeight:      800,
              letterSpacing:   "0.1em",
              textTransform:   "uppercase",
              display:         "flex",
              alignItems:      "center",
              justifyContent:  "center",
              fontFamily:      "'General Sans', sans-serif",
              /* On touch devices it's visible; on desktop subtle until hovered */
              opacity:         hovered ? 1 : 0,
              transform:       hovered ? "translateY(0)" : "translateY(4px)",
              transition:      "opacity 0.22s ease, transform 0.22s ease",
              pointerEvents:   "none",
            }}
            className={s.quickShopBtnDisabled}
          >
            {isComingSoon ? "Coming Soon" : "Currently unavailable"}
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onQuickShop && onQuickShop(); }}
            aria-label={`Quick shop ${product.name}`}
            className={s.quickShopBtn}
          >
            Quick Shop
          </button>
        )}
      </div>

      {/* Product info */}
      <div
        style={{
          paddingTop:    "0.75rem",
          display:       "flex",
          flexDirection: "column",
          gap:           "0.2rem",
        }}
      >
        <span
          style={{
            fontFamily:    "'General Sans', sans-serif",
            fontSize:      "0.6875rem",
            fontWeight:    800,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color:         isAnime ? "#032026" : "rgba(3,32,38,0.5)",
          }}
        >
          {product.collectionLabel}
        </span>
        <span
          style={{
            fontFamily:    "'General Sans', sans-serif",
            fontSize:      "clamp(0.875rem,1.3vw,1rem)",
            fontWeight:    700,
            color:         "#0D1518",
            lineHeight:    1.3,
            letterSpacing: "-0.01em",
          }}
        >
          {product.name}
        </span>
        <div
          style={{
            display:    "flex",
            alignItems: "baseline",
            gap:        "0.5rem",
            marginTop:  "0.1rem",
          }}
        >
          {!canBuy ? (
            <span
              style={{
                fontFamily: "'General Sans', sans-serif",
                fontSize:   "0.875rem",
                fontWeight: 700,
                color:      "#EAB308",
                fontStyle:  "normal",
              }}
            >
              {isComingSoon ? "Available soon" : "Currently unavailable"}
            </span>
          ) : (
            <>
              <span
                style={{
                  fontFamily: "'General Sans', sans-serif",
                  fontSize:   "0.9375rem",
                  fontWeight: 800,
                  color:      "#0D1518",
                }}
              >
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.mrp > product.price && (
                <span
                  style={{
                    fontFamily:    "'General Sans', sans-serif",
                    fontSize:      "0.75rem",
                    color:         "rgba(3,32,38,0.45)",
                    textDecoration: "line-through",
                  }}
                >
                  ₹{product.mrp.toLocaleString("en-IN")}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
