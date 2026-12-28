"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar  from "../components/Navbar";
import Footer  from "../components/Footer";
import ProductCard from "../components/shop/ProductCard";
import { useShopping } from "../components/shop/ShoppingProvider";
import { STOREFRONT_PRODUCTS, SHOP_ASSETS } from "../components/shop/data/demoProducts";
import s from "../components/shop/shop.module.css";

/*
  TEMPORARY CATALOGUE NOTE:
  Products are sourced from app/components/shop/data/demoProducts.js.
  When real ClosetRush product data is available, update demoProducts.js
  or replace DEMO_PRODUCTS with an API-fetched catalogue — no component
  changes required.
*/

const COLLECTIONS = [
  { id: "all",     label: "All Bedding"       },
  { id: "anime",   label: "The Anime Edit"    },
  // Classic Edit hidden during single-product launch
  // { id: "classic", label: "The Classic Edit"  },
];

const SORT_OPTIONS = [
  { value: "featured",   label: "Featured"           },
  { value: "newest",     label: "Newest"             },
  { value: "price_asc",  label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export default function ShopPage() {
  const { openProduct, catalogueProducts } = useShopping();

  // Merge live pricing into storefront products
  const displayProducts = React.useMemo(() => {
    if (!catalogueProducts) return STOREFRONT_PRODUCTS;
    return catalogueProducts.filter((p) => !p.hideFromStorefront);
  }, [catalogueProducts]);

  const [activeCollection, setActiveCollection] = useState("all");
  const [sort, setSort] = useState("featured");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  /* ── Filtered + sorted catalogue ── */
  const products = useMemo(() => {
    let list = displayProducts.filter((p) =>
      activeCollection === "all" ? true : p.collection === activeCollection
    );
    if (onlyAvailable) list = list.filter((p) => p.available);

    list = [...list].sort((a, b) => {
      if (sort === "price_asc")  return a.price - b.price;
      if (sort === "price_desc") return b.price - a.price;
      if (sort === "newest")     return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
      return 0;
    });

    return list;
  }, [displayProducts, activeCollection, sort, onlyAvailable]);

  return (
    <div className={s.shop}>
      <Navbar />
      {/* Suspense boundary required for useSearchParams in Next.js App Router */}
      <Suspense fallback={null}>
        <AutoOpenProduct openProduct={openProduct} products={displayProducts} />
      </Suspense>

      {/* ── Shop banner — using active product image ── */}
      <header className={s.banner} style={{ marginTop: "72px" }}>
        <img
          src={SHOP_ASSETS.banner}
          alt="ClosetRush anime bedsheet collection — Luffy series"
          className={s.bannerImg}
          loading="eager"
          decoding="async"
        />
        <div className={s.bannerContent}>
          <p className={s.bannerEyebrow}>The ClosetRush Collection</p>
          <h1 className={s.bannerH1}>Sleep like it matters.</h1>
          <p className={s.bannerSub}>Premium bedding, made for the generation that refuses to settle.</p>
        </div>
      </header>

      {/* ── Collection tabs ── */}
      <nav className={s.collectionNav} aria-label="Browse by collection">
        <div className={s.collectionNavInner}>
          {COLLECTIONS.map((col) => (
            <button
              key={col.id}
              className={[s.collectionTab, activeCollection === col.id ? s.active : ""].join(" ")}
              onClick={() => setActiveCollection(col.id)}
              type="button"
              aria-pressed={activeCollection === col.id}
            >
              {col.label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Toolbar ── */}
      <div className={s.toolbar} role="toolbar" aria-label="Catalogue options">
        <div className={s.toolbarLeft}>
          <span className={s.toolbarCount}>
            {products.length} {products.length === 1 ? "product" : "products"}
          </span>
          <button
            className={[s.toolbarBtn, onlyAvailable ? s.toolbarBtnActive : ""].join(" ")}
            onClick={() => setOnlyAvailable((v) => !v)}
            type="button"
            aria-pressed={onlyAvailable}
          >
            {onlyAvailable ? "✓ Available Only" : "Filter: Available"}
          </button>
        </div>

        <label htmlFor="shop-sort" className="sr-only">Sort products</label>
        <select
          id="shop-sort"
          className={s.sortSelect}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* ── Product Grid ── */}
      <main id="shop-catalogue">
        {products.length === 0 ? (
          <div style={{ textAlign: "center", padding: "5rem 2rem", color: "var(--s-muted)" }}>
            <p style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.5rem" }}>
              No products found.
            </p>
            <p style={{ fontSize: "0.875rem" }}>
              Try a different collection or remove the availability filter.
            </p>
          </div>
        ) : (
          <div className={s.grid}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

// ── Auto-open product overlay from URL ?open=productId ────────────────────────
function AutoOpenProduct({ openProduct, products }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const productId = searchParams?.get("open");
    if (!productId) return;
    const product = products.find((p) => p.id === productId);
    if (product) {
      const t = setTimeout(() => openProduct(product), 300);
      return () => clearTimeout(t);
    }
  }, [searchParams, openProduct, products]);
  return null;
}
