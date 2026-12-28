"use client";
import React, { useState } from "react";
import { X } from "lucide-react";
import { useShopping, OV } from "./ShoppingProvider";
import SizeSelector from "./SizeSelector";
import QtyControl from "./QtyControl";
import s from "./shop.module.css";

export default function QuickShopOverlay() {
  const { overlay, overlayData: product, closeOverlay, openProduct, addToCart, openBuyNow } = useShopping();
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);

  // Auto-select when only one size (Phase 3)
  React.useEffect(() => {
    if (!product) return;
    const sizes = product.sizes || product.availableSizes || [];
    if (sizes.length === 1) setSize(sizes[0]);
    else setSize("");
  }, [product?.id]);

  if (overlay !== OV.QUICK_SHOP || !product) return null;

  const handleAdd = () => {
    if (!size) { setSizeError(true); return; }
    addToCart(product, size, qty);
  };

  const handleBuy = () => {
    if (!size) { setSizeError(true); return; }
    openBuyNow(product, size, qty);
  };

  const handleViewFull = () => { openProduct(product); };

  const isAnime = product.collection === "anime";

  return (
    <>
      <div className={s.backdrop} onClick={closeOverlay} aria-hidden="true" />
      <div
        className={s.quickShop}
        role="dialog"
        aria-modal="true"
        aria-label={`Quick shop: ${product.name}`}
      >
        <button className={s.overlayClose} onClick={closeOverlay} aria-label="Close">
          <X size={16} strokeWidth={2} />
        </button>

        <img src={product.images[0]} alt={product.name} className={s.quickShopImg} loading="lazy" />

        <div className={s.quickShopBody}>
          <div>
            <span className={isAnime ? s.cardAnimeCollection : s.quickShopCollection}>
              {product.collectionLabel}
            </span>
            <h3 className={s.quickShopName}>{product.name}</h3>
            {!product.isComingSoon && (
              <p className={s.quickShopPrice}>₹{product.price.toLocaleString("en-IN")}</p>
            )}
          </div>

          {product.isComingSoon ? (
            <div className={s.detailComingSoon}>
              <p className={s.detailComingSoonTitle}>Coming Soon</p>
              <p>This design is part of our upcoming Anime Edit collection. Join the waitlist to be notified.</p>
            </div>
          ) : (
            <>
              <SizeSelector product={product} selectedSize={size} onSelect={setSize} showError={sizeError} />
              <QtyControl qty={qty} onChange={setQty} />
              <div className={s.btnPair}>
                <button className={s.btnCart} onClick={handleAdd} type="button">Add to Bag</button>
                <button className={s.btnBuyNow} onClick={handleBuy} type="button">Buy Now</button>
              </div>
            </>
          )}

          <button className={s.viewFull} onClick={handleViewFull} type="button">
            View full details
          </button>
        </div>
      </div>
    </>
  );
}
