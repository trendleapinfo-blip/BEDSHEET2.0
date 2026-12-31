"use client";

/**
 * ProductCard — Shop page product card
 *
 * Layout:
 *   - Image wrapper (4:5 aspect ratio) contains the product photo, badges,
 *     and the Quick Shop button absolutely positioned at the bottom.
 *   - Product info (collection label, name, price) below the image.
 *
 * Quick Shop behaviour:
 *   - Desktop: revealed by CSS on .card:hover (opacity 0 → 1, slides up).
 *   - Touch (hover:none): always visible via @media (hover:none) in CSS.
 *   - Keyboard: :focus-visible makes it visible even without hover.
 *
 * Image swap:
 *   - Primary image (.cardImg) always visible.
 *   - Alternate image (.cardImgAlt) fades in on hover ONLY when it exists.
 *   - data-has-alt="true" on the article triggers the CSS opacity:0 rule
 *     for the primary image, so it only hides when a real alternate is present.
 *
 * Business rules:
 *   canBuy = available && !isComingSoon && price > 0
 *   Coming Soon: show card, badge, name. No price, no Quick Shop.
 */

import React, { useState } from "react";
import { useShopping } from "./ShoppingProvider";
import s from "./shop.module.css";

export default function ProductCard({ product }) {
  const { openProduct, openQuickShop } = useShopping();
  const [altLoaded, setAltLoaded] = useState(false);

  const isAnime    = product.collection === "anime";
  const soon       = Boolean(product.isComingSoon);
  const canBuy     = !soon && product.available === true &&
                     Number.isFinite(product.price) && product.price > 0;
  const hasAltImg  = Boolean(product.images[1]);

  const handleOpenDetail = () => {
    if (canBuy) openProduct(product);
  };

  return (
    <article
      className={s.card}
      /* Only set data-has-alt when the alternate image has actually loaded.
         This prevents the primary image from disappearing while the alt loads
         or if the alt fails to load entirely. */
      data-has-alt={altLoaded ? "true" : undefined}
    >
      {/* ── Image wrapper ─────────────────────────────────────────────
          Quick Shop is INSIDE this wrapper (absolutely positioned).
          The wrapper itself is the interactive element for product detail.
          The Quick Shop button stops propagation so both can coexist.
          ────────────────────────────────────────────────────────────── */}
      <div
        className={s.cardImgWrap}
        onClick={handleOpenDetail}
        role={canBuy ? "button" : undefined}
        tabIndex={canBuy ? 0 : undefined}
        style={{ cursor: canBuy ? "pointer" : "default" }}
        onKeyDown={(e) => {
          if (canBuy && e.target === e.currentTarget &&
              (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            handleOpenDetail();
          }
        }}
        aria-label={canBuy ? `View details for ${product.name}` : undefined}
      >
        {/* Primary image — always visible until alt is confirmed loaded */}
        <img
          src={product.images[0]}
          alt={product.name}
          className={s.cardImg}
          loading="lazy"
          decoding="async"
        />

        {/* Alternate image — only rendered when it exists.
            Sets altLoaded=true onLoad so data-has-alt activates the swap. */}
        {hasAltImg && (
          <img
            src={product.images[1]}
            alt={`${product.name} alternate view`}
            className={s.cardImgAlt}
            loading="lazy"
            decoding="async"
            onLoad={() => setAltLoaded(true)}
            onError={() => setAltLoaded(false)}
          />
        )}

        {/* Badges */}
        {soon && (
          <span className={`${s.cardBadge} ${s.cardBadgeSoon}`}>
            Coming Soon
          </span>
        )}
        {product.isNew && !soon && (
          <span className={`${s.cardBadge} ${s.cardBadgeNew}`}>
            New
          </span>
        )}
        {isAnime && !product.isNew && !soon && (
          <span className={`${s.cardBadge} ${s.cardBadgeAnime}`}>
            {product.collectionLabel === "The Anime Edit" ? "Anime Edit" : product.collectionLabel}
          </span>
        )}

        {/* Quick Shop — absolute, bottom of image, hover-revealed on desktop,
            always visible on touch, focus-visible for keyboard. */}
        {canBuy && (
          <button
            type="button"
            className={s.cardQuickShop}
            onClick={(e) => {
              e.stopPropagation();
              openQuickShop(product);
            }}
            aria-label={`Quick shop ${product.name}`}
          >
            Quick Shop
          </button>
        )}
      </div>

      {/* ── Product info ──────────────────────────────────────────────── */}
      <div
        className={s.cardBody}
        onClick={handleOpenDetail}
        style={{ cursor: canBuy ? "pointer" : "default" }}
      >
        <span className={isAnime ? s.cardAnimeCollection : s.cardCollection}>
          {product.collectionLabel}
        </span>
        <span className={s.cardName}>{product.name}</span>
        <div className={s.cardPriceRow}>
          {!canBuy ? (
            <span className={s.cardComingSoon}>
              {soon ? "Available soon" : "Currently unavailable"}
            </span>
          ) : (
            <>
              <span className={s.cardPrice}>
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.mrp > product.price && (
                <span className={s.cardMrp}>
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
