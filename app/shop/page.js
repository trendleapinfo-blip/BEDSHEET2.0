"use client";

/**
 * ClosetRush — Shop Page
 *
 * Usability audit fixes applied:
 *   Issue 1  — Consistent typography: Clash Display headings, General Sans UI
 *   Issue 2  — Button system: .toolbarBtn / .toolbarBtnActive / .shopHeroCta
 *   Issue 3  — Hero CTA: "Shop the Collection" anchor → #shop-catalogue
 *   Issue 4  — Consistent text colours via --s-* tokens
 *   Issue 5  — .bannerEyebrow raised to 13px desktop / 12px mobile
 *   Issue 6  — Shared container padding aligns nav, toolbar, grid left edges
 *   Issue 7  — Quick Shop always visible (opacity: 0.92 desktop, 1 touch)
 *   Issue 8  — Navbar alignment: collectionNavInner uses same padding as toolbar/grid
 *
 * Metadata note: This is a client component. Metadata is set via the
 * route-level layout in app/layout.js (template: "%s | ClosetRush").
 * A <title> tag in the <head> override is not possible from client components.
 * Page-specific meta is handled by the layout template.
 */

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown, Check } from "lucide-react";
import Navbar  from "../components/Navbar";
import Footer  from "../components/Footer";
import ProductCard from "../components/shop/ProductCard";
import { useShopping } from "../components/shop/ShoppingProvider";
import { storefrontTabs } from "@/lib/d2cTabs";
import { SHOP_ASSETS } from "../components/shop/data/demoProducts";
import s from "../components/shop/shop.module.css";

const SORT_OPTIONS = [
  { value: "featured",   label: "Featured"           },
  { value: "newest",     label: "Newest"             },
  { value: "price_asc",  label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export default function ShopPage() {
  const { openProduct, catalogueProducts, productsLoading } = useShopping();

  const displayProducts = React.useMemo(() => {
    if (!Array.isArray(catalogueProducts)) return [];
    return catalogueProducts.filter((p) => !p.hideFromStorefront);
  }, [catalogueProducts]);

  const collections = useMemo(() => storefrontTabs(displayProducts, "All Bedding"), [displayProducts]);
  const [selected, setActiveCollection] = useState("all");
  const current = collections.find(c => c.id === selected) || collections[0];
  const activeCollection = current.id;
  const [sort, setSort] = useState("featured");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  /* Filtered + sorted catalogue
     Coming Soon products with null/undefined prices are excluded from
     price sort to prevent zero-price artefacts */
  const products = useMemo(() => {
    let list = displayProducts.filter((p) =>
      activeCollection === "all" ? true : p.collection === activeCollection
    );
    if (onlyAvailable) list = list.filter((p) => p.available);

    list = [...list].sort((a, b) => {
      if (sort === "price_asc") {
        const pa = a.isComingSoon || !Number.isFinite(a.price) ? Infinity : a.price;
        const pb = b.isComingSoon || !Number.isFinite(b.price) ? Infinity : b.price;
        return pa - pb;
      }
      if (sort === "price_desc") {
        const pa = a.isComingSoon || !Number.isFinite(a.price) ? -Infinity : a.price;
        const pb = b.isComingSoon || !Number.isFinite(b.price) ? -Infinity : b.price;
        return pb - pa;
      }
      if (sort === "newest") return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
      /* "featured": purchasable products first, then coming soon */
      if (sort === "featured") {
        const af = a.available && !a.isComingSoon ? 0 : 1;
        const bf = b.available && !b.isComingSoon ? 0 : 1;
        return af - bf;
      }
      return 0;
    });

    return list;
  }, [displayProducts, activeCollection, sort, onlyAvailable]);

  return (
    <div className={s.shop}>
      <Navbar />
      {/* Suspense required for useSearchParams in Next.js App Router */}
      <Suspense fallback={null}>
        <AutoOpenProduct openProduct={openProduct} products={displayProducts} />
      </Suspense>

      {/* ── Shop hero banner ── */}
      <header
        className={s.banner}
        
      >
        <img
          src={SHOP_ASSETS.banner}
          alt="ClosetRush anime bedsheet collection"
          className={s.bannerImg}
          loading="eager"
          decoding="async"
        />
        <div className={s.bannerContent}>
          {/* Issue 5: eyebrow raised to 13px via CSS override */}
          <p className={s.bannerEyebrow}>The ClosetRush Collection</p>

          {/* Issue 1: heading uses Clash Display via .bannerH1 */}
          <h1 className={s.bannerH1}>Sleep like it matters.</h1>

          {/* Issue 1 & 4: sub text uses UI font + consistent colour */}
          <p className={s.bannerSub}>
            Premium bedding, made for the generation that refuses to settle.
          </p>

          {/* Issue 3: Hero CTA — primary teal button, anchors to catalogue */}
          <a
            href="#shop-catalogue"
            className={s.shopHeroCta}
          >
            Shop the Collection
            <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* ── Collection tabs — Issue 6 & 8: shared container padding ── */}
      <nav
        className={s.collectionNav}
        aria-label="Browse by collection"
        style={{ scrollMarginTop: "80px" }}
      >
        {/* Issue 8: collectionNavInner uses same padding var as toolbar/grid */}
        <div className={s.collectionNavInner} style={{ overflowX: "auto" }}>
          {collections.map((col) => (
            <button
              key={col.id}
              style={{ flexShrink: 0 }}
              className={[
                s.collectionTab,
                activeCollection === col.id ? s.active : "",
              ].join(" ")}
              onClick={() => setActiveCollection(col.id)}
              type="button"
              aria-pressed={activeCollection === col.id}
            >
              {col.label}
            </button>
          ))}
        </div>
      </nav>

      {(current.image || current.description) && (
        <div style={{
          display: "flex", alignItems: "center", gap: "1rem", margin: "1.25rem auto 0",
          maxWidth: "var(--s-max, 1280px)", paddingInline: "var(--s-px, 1.25rem)",
        }}>
          {current.image && <img src={current.image} alt="" loading="lazy" width={76} height={76}
            style={{ objectFit: "cover", flexShrink: 0, borderRadius: 8 }} />}
          {current.description && <p style={{ overflowWrap: "anywhere" }}>{current.description}</p>}
        </div>
      )}

      {/* ── Toolbar — Issue 2, 4, 6: aligned, accessible, consistent ── */}
      <div
        className={s.toolbar}
        role="toolbar"
        aria-label="Catalogue options"
      >
        <div className={s.toolbarLeft}>
          {/* Issue 4: consistent muted colour */}
          <span className={s.toolbarCount}>
            {products.length} {products.length === 1 ? "product" : "products"}
          </span>

          {/* Issue 2 & 6: filter button with check icon for selected state */}
          <button
            className={[
              s.toolbarBtn,
              onlyAvailable ? s.toolbarBtnActive : "",
            ].join(" ")}
            onClick={() => setOnlyAvailable((v) => !v)}
            type="button"
            aria-pressed={onlyAvailable}
          >
            {onlyAvailable && (
              <Check size={14} aria-hidden="true" />
            )}
            Available only
          </button>
        </div>

        {/* Issue 1 & 2: sort select uses UI font */}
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

      {/* ── Product Grid — Issue 6: scroll-margin for hero CTA ── */}
      <main
        id="shop-catalogue"
        style={{ scrollMarginTop: "80px" }}
      >
        {/* Loading state — avoids misleading "No products found" flash */}
        {productsLoading ? (
          <div className={s.emptyState}>
            <p className={s.emptyStateSub} aria-live="polite">
              Loading products…
            </p>
          </div>
        ) : products.length === 0 ? (
          <div className={s.emptyState}>
            <p className={s.emptyStateTitle}>No products found.</p>
            <p className={s.emptyStateSub}>
              {onlyAvailable
                ? "Remove the availability filter to see all products."
                : "Try a different collection."}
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

/* Auto-open product overlay from URL ?open=productId */
function AutoOpenProduct({ openProduct, products }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const productId = searchParams?.get("open");
    if (!productId) return;
    const product = products.find((p) => p.id === productId);
    if (product && product.available && !product.isComingSoon) {
      const t = setTimeout(() => openProduct(product), 300);
      return () => clearTimeout(t);
    }
  }, [searchParams, openProduct, products]);
  return null;
}
