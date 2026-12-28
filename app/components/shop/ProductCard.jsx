"use client";
import React from "react";
import { useShopping } from "./ShoppingProvider";
import s from "./shop.module.css";

export default function ProductCard({ product }) {
  const { openProduct, openQuickShop } = useShopping();
  const isAnime = product.collection === "anime";
  const soon = Boolean(product.isComingSoon);
  const canBuy = !soon && product.available === true && Number.isFinite(product.price) && product.price > 0;
  const view = () => { if (canBuy) openProduct(product); };

  return (
    <article className={s.card}>
      {/* Images */}
      <div
        className={s.cardImgWrap}
        onClick={view}
        role={canBuy ? "button" : undefined}
        tabIndex={canBuy ? 0 : undefined}
        style={{ cursor: canBuy ? "pointer" : "default" }}
        onKeyDown={(e) => {
          if (canBuy && e.target === e.currentTarget && ["Enter", " "].includes(e.key)) {
            e.preventDefault();
            view();
          }
        }}
        aria-label={canBuy ? "View details for " + product.name : undefined}
      >
        <img src={product.images[0]} alt={product.name} className={s.cardImg} loading="lazy" decoding="async" />
        {product.images[1] && (
          <img src={product.images[1]} alt={`${product.name} alternate view`} className={s.cardImgAlt} loading="lazy" decoding="async" />
        )}

        {/* Badges */}
        {product.isComingSoon && <span className={`${s.cardBadge} ${s.cardBadgeSoon}`}>Coming Soon</span>}
        {product.isNew && !product.isComingSoon && <span className={`${s.cardBadge} ${s.cardBadgeNew}`}>New</span>}
        {isAnime && !product.isNew && !product.isComingSoon && (
          <span className={`${s.cardBadge} ${s.cardBadgeAnime}`}>Anime Edit</span>
        )}

        {/* Quick Shop */}
        {canBuy && <button type="button"
          className={s.cardQuickShop}
          onClick={(e) => { e.stopPropagation(); openQuickShop(product); }}
          aria-label={`Quick shop ${product.name}`}
        >
          Quick Shop
        </button>}
      </div>

      {/* Text */}
      <div
        className={s.cardBody}
        onClick={view}
        style={{ cursor: canBuy ? "pointer" : "default" }}
      >
        <span className={isAnime ? s.cardAnimeCollection : s.cardCollection}>
          {product.collectionLabel}
        </span>
        <span className={s.cardName}>{product.name}</span>
        <div className={s.cardPriceRow}>
          {!canBuy ? (
            <span className={s.cardComingSoon}>{soon ? "Available soon" : "Currently unavailable"}</span>
          ) : (
            <>
              <span className={s.cardPrice}>₹{product.price.toLocaleString("en-IN")}</span>
              {product.mrp > product.price && (
                <span className={s.cardMrp}>₹{product.mrp.toLocaleString("en-IN")}</span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
