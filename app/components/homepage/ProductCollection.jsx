"use client";

/**
 * ProductCollection — Unified Shoppable Product Grid
 *
 * Homepage section: All Products / Anime Edit / Classic Edit tabs
 * Uses existing DEMO_PRODUCTS + ShoppingProvider for Add to Bag / Buy Now.
 * Clicking a card opens the existing ProductDetailOverlay.
 */

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STOREFRONT_PRODUCTS } from "../shop/data/demoProducts";
import { useShopping } from "../shop/ShoppingProvider";

const TABS = [
  { id: "all",   label: "All Products" },
  { id: "anime", label: "Anime Edit"   },
];

export default function ProductCollection() {
  const [activeTab, setActiveTab] = useState("all");
  const { openProduct, openQuickShop, catalogueProducts } = useShopping();

  // Use live catalogue products if available, fall back to static
  const sourceProducts = catalogueProducts || STOREFRONT_PRODUCTS;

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
      style={{ background: "#FAF9F6", borderTop: "1px solid rgba(3,32,38,0.08)" }}
    >
      <div style={{ maxWidth: 1280, marginInline: "auto", padding: "clamp(3rem,6vw,5rem) clamp(1.25rem,4.5vw,4.5rem)" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "1rem", marginBottom: "clamp(1.5rem,3vw,2.5rem)", flexWrap: "wrap" }}>
          <h2 style={{
            fontFamily: "'Clash Display', sans-serif",
            fontSize: "clamp(1.5rem,3.5vw,2.5rem)",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            color: "#032026",
            lineHeight: 1.05,
            margin: 0,
          }}>
            Shop Our Collection
          </h2>
          <Link
            href="/shop"
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.8125rem",
              fontWeight: 600,
              color: "#032026",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
              borderBottom: "1.5px solid rgba(3,32,38,0.2)",
              paddingBottom: "0.1rem",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            View All <ArrowRight size={13} strokeWidth={2.2} />
          </Link>
        </div>

        {/* Collection tabs */}
        <div
          role="tablist"
          aria-label="Filter by collection"
          style={{
            display: "flex",
            gap: 0,
            borderBottom: "1px solid rgba(3,32,38,0.12)",
            marginBottom: "clamp(1.5rem,3vw,2.5rem)",
            overflowX: "auto",
            scrollbarWidth: "none",
          }}
        >
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "0.75rem 1.25rem",
                  fontFamily: "'General Sans', sans-serif",
                  fontSize: "0.8125rem",
                  fontWeight: active ? 800 : 600,
                  color: active ? "#032026" : "rgba(13,21,24,0.5)",
                  background: "none",
                  border: "none",
                  borderBottom: `2px solid ${active ? "#05D4B5" : "transparent"}`,
                  marginBottom: "-1px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  letterSpacing: "0.02em",
                  transition: "color 180ms ease, border-color 180ms ease",
                  flexShrink: 0,
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Product grid */}
        {products.length === 0 ? (
          <p style={{ textAlign: "center", color: "rgba(3,32,38,0.4)", padding: "3rem 0", fontFamily: "'General Sans', sans-serif" }}>
            No products in this collection yet.
          </p>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: "clamp(1rem,2vw,1.5rem)",
          }}
          className="product-grid"
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => openProduct(product)}
                onQuickShop={() => openQuickShop(product)}
              />
            ))}
          </div>
        )}

        {/* View all CTA */}
        <div style={{ marginTop: "clamp(2rem,4vw,3rem)", textAlign: "center" }}>
          <Link
            href="/shop"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.9375rem 2.5rem",
              background: "#05D4B5",
              color: "#032026",
              fontFamily: "'General Sans', sans-serif",
              fontSize: "0.875rem",
              fontWeight: 700,
              letterSpacing: "0.05em",
              textDecoration: "none",
              textTransform: "uppercase",
              transition: "background 180ms ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#04BCA0"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "#032026"; }}
          >
            View All Products
            <ArrowRight size={15} strokeWidth={2} />
          </Link>
        </div>
      </div>

      {/* Responsive grid override */}
      <style>{`
        @media (min-width: 640px) { .product-grid { grid-template-columns: repeat(3, 1fr) !important; } }
        @media (min-width: 1024px) { .product-grid { grid-template-columns: repeat(4, 1fr) !important; } }
      `}</style>
    </section>
  );
}

/* ── Inline Product Card ─────────────────────────────────────── */
function ProductCard({ product, onOpen, onQuickShop }) {
  const [hovered, setHovered] = useState(false);
  const isAnime = product.collection === "anime";

  return (
    <article
      style={{ cursor: "pointer", position: "relative" }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onOpen}
    >
      {/* Image container — 4:5 ratio */}
      <div style={{ position: "relative", width: "100%", aspectRatio: "4/5", overflow: "hidden", background: "#E8E6E0" }}>
        <img
          src={product.images[0]}
          alt={product.name}
          style={{
            position: "absolute", inset: 0, width: "100%", height: "100%",
            objectFit: "cover",
            opacity: hovered && product.images[1] ? 0 : 1,
            transform: hovered ? "scale(1.04)" : "scale(1)",
            transition: "transform 0.5s ease, opacity 0.3s ease",
          }}
          loading="lazy"
          decoding="async"
        />
        {product.images[1] && (
          <img
            src={product.images[1]}
            alt={`${product.name} alternate view`}
            style={{
              position: "absolute", inset: 0, width: "100%", height: "100%",
              objectFit: "cover",
              opacity: hovered ? 1 : 0,
              transition: "opacity 0.3s ease",
            }}
            loading="lazy"
            decoding="async"
          />
        )}

        {/* Badge */}
        {product.isComingSoon && (
          <span style={{ position: "absolute", top: "0.75rem", left: "0.75rem", zIndex: 2, background: "#05D4B5", color: "#032026", fontSize: "0.55rem", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", padding: "0.2rem 0.5rem" }}>
            Coming Soon
          </span>
        )}
        {product.isNew && !product.isComingSoon && (
          <span style={{ position: "absolute", top: "0.75rem", left: "0.75rem", zIndex: 2, background: "#05D4B5", color: "#032026", fontSize: "0.55rem", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", padding: "0.2rem 0.5rem" }}>
            New
          </span>
        )}

        {/* Quick Shop hover button */}
        <button
          onClick={(e) => { e.stopPropagation(); onQuickShop(); }}
          aria-label={`Quick shop ${product.name}`}
          style={{
            position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 3,
            padding: "0.75rem",
            background: "rgba(250,249,246,0.96)",
            color: "#032026",
            fontSize: "0.6875rem",
            fontWeight: 800,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            border: "none",
            cursor: "pointer",
            opacity: hovered ? 1 : 0,
            transform: hovered ? "translateY(0)" : "translateY(4px)",
            transition: "opacity 0.22s ease, transform 0.22s ease",
            fontFamily: "'General Sans', sans-serif",
          }}
        >
          Quick Shop
        </button>
      </div>

      {/* Product info */}
      <div style={{ paddingTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
        <span style={{
          fontFamily: "'General Sans', sans-serif",
          fontSize: "0.6rem",
          fontWeight: 800,
          letterSpacing: "0.18em",
          textTransform: "uppercase",
          color: isAnime ? "#032026" : "rgba(3,32,38,0.5)",
        }}>
          {product.collectionLabel}
        </span>
        <span style={{
          fontFamily: "'General Sans', sans-serif",
          fontSize: "clamp(0.875rem,1.3vw,1rem)",
          fontWeight: 700,
          color: "#0D1518",
          lineHeight: 1.3,
          letterSpacing: "-0.01em",
        }}>
          {product.name}
        </span>
        <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", marginTop: "0.1rem" }}>
          {product.isComingSoon ? (
            <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.6875rem", fontWeight: 700, color: "rgba(3,32,38,0.5)", fontStyle: "italic" }}>
              Available soon
            </span>
          ) : (
            <>
              <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.9375rem", fontWeight: 800, color: "#0D1518" }}>
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.mrp > product.price && (
                <span style={{ fontFamily: "'General Sans', sans-serif", fontSize: "0.75rem", color: "rgba(3,32,38,0.45)", textDecoration: "line-through" }}>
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
