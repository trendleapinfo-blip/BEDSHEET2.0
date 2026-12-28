"use client";
import React, { useState } from "react";
import { X, ChevronDown } from "lucide-react";
import { useShopping, OV } from "./ShoppingProvider";
import SizeSelector from "./SizeSelector";
import QtyControl from "./QtyControl";
import s from "./shop.module.css";

const INFO_SECTIONS = [
  {
    key: "includes",
    label: "What's Included",
    render: (p) => <ul>{p.includes.map((x) => <li key={x}>{x}</li>)}</ul>,
  },
  {
    key: "care",
    label: "Care Instructions",
    render: (p) => <p>{p.care}</p>,
  },
  {
    key: "delivery",
    label: "Delivery Information",
    render: () => (
      <p>
        Orders are processed within 1–3 business days. Delivery timelines vary
        by location. Exact delivery windows will be confirmed at checkout.
      </p>
    ),
  },
  {
    key: "returns",
    label: "Returns & Exchange",
    render: () => (
      <p>
        Unused, sealed items may be exchanged within 7 days of delivery.
        Contact our support team to initiate an exchange.
      </p>
    ),
  },
];

export default function ProductDetailOverlay() {
  const { overlay, overlayData: product, closeOverlay, addToCart, openBuyNow } =
    useShopping();
  const [imgIdx, setImgIdx]           = useState(0);
  const [size, setSize]               = useState("");
  const [qty, setQty]                 = useState(1);
  const [sizeError, setSizeError]     = useState(false);
  const [openSection, setOpenSection] = useState(null);

  // Auto-select size when only one is available (Phase 3: Single only launch)
  React.useEffect(() => {
    if (!product) return;
    const sizes = product.sizes || product.availableSizes || [];
    if (sizes.length === 1) {
      setSize(sizes[0]);
    } else {
      setSize("");
    }
  }, [product?.id]);

  if (overlay !== OV.PRODUCT || !product) return null;

  const isAnime = product.collection === "anime";
  const img     = product.images[imgIdx] || product.images[0];
  const availableSizes = product.sizes || product.availableSizes || [];
  const hasOnlyOneSize = availableSizes.length === 1;

  const handleAdd = () => {
    if (!size) { setSizeError(true); return; }
    addToCart(product, size, qty);
  };
  const handleBuy = () => {
    if (!size) { setSizeError(true); return; }
    openBuyNow(product, size, qty);
  };

  return (
    <>
      {/* Backdrop — dims the catalogue beneath, z-index 100 */}
      <div
        className={s.backdrop}
        onClick={closeOverlay}
        aria-hidden="true"
      />

      {/*
        Dialog — z-index 110, fully opaque.
        background-color set both via CSS module AND as inline style so
        it is never transparent regardless of CSS variable resolution.
      */}
      <div
        className={s.detail}
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        style={{ backgroundColor: "#F8F7F2" }}
      >
        {/* Close button — absolutely positioned inside the dialog */}
        <button
          className={s.overlayClose}
          onClick={closeOverlay}
          aria-label="Close product details"
          style={{ zIndex: 20 }}
        >
          <X size={16} strokeWidth={2} />
        </button>

        {/* Two-column inner layout */}
        <div className={s.detailInner}>

          {/* ── Left: Image gallery ── */}
          <div className={s.detailGallery}>
            <img
              src={img}
              alt={product.name}
              className={s.detailMainImg}
              loading="eager"
            />
            {product.images.length > 1 && (
              <div className={s.detailThumbs}>
                {product.images.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`${product.name} view ${i + 1}`}
                    className={[
                      s.detailThumb,
                      i === imgIdx ? s.detailThumbActive : "",
                    ].join(" ")}
                    onClick={() => setImgIdx(i)}
                    loading="lazy"
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Right: Product info — explicitly opaque ── */}
          <div
            className={s.detailInfo}
            style={{ backgroundColor: "#F8F7F2" }}
          >
            {/* Collection + name */}
            <div>
              <span
                className={
                  isAnime ? s.detailAnimeCollection : s.detailCollection
                }
              >
                {product.collectionLabel}
              </span>
              <h2 className={s.detailName}>{product.name}</h2>
            </div>

            {/* Price */}
            {!product.isComingSoon && (
              <div className={s.detailPriceRow}>
                <span className={s.detailPrice}>
                  ₹{product.price.toLocaleString("en-IN")}
                </span>
                {product.mrp > product.price && (
                  <span className={s.detailMrp}>
                    ₹{product.mrp.toLocaleString("en-IN")}
                  </span>
                )}
                {product.mrp > product.price && (
                  <span className={s.savedBadge}>
                    Save ₹{(product.mrp - product.price).toLocaleString("en-IN")}
                  </span>
                )}
              </div>
            )}

            {/* Description */}
            <p className={s.detailDesc}>{product.description}</p>

            <hr className={s.detailDivider} />

            {/* Purchase controls */}
            {product.isComingSoon ? (
              <div className={s.detailComingSoon}>
                <p className={s.detailComingSoonTitle}>Coming Soon</p>
                <p>
                  This design is part of our upcoming Anime Edit collection.
                  Character design, pricing and availability will be announced
                  soon.
                </p>
              </div>
            ) : (
              <>
                <SizeSelector
                  product={product}
                  selectedSize={size}
                  onSelect={(v) => {
                    setSize(v);
                    setSizeError(false);
                  }}
                  showError={sizeError}
                />

                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <QtyControl qty={qty} onChange={setQty} />
                </div>

                <div className={s.btnPair}>
                  <button
                    className={s.btnCart}
                    onClick={handleAdd}
                    type="button"
                  >
                    Add to Bag
                  </button>
                  <button
                    className={s.btnBuyNow}
                    onClick={handleBuy}
                    type="button"
                  >
                    Buy Now
                  </button>
                </div>
              </>
            )}

            <hr className={s.detailDivider} />

            {/* Expandable product info */}
            <div className={s.infoAccordion}>
              {INFO_SECTIONS.map((sec) => (
                <div className={s.infoRow} key={sec.key}>
                  <button
                    className={s.infoTrigger}
                    onClick={() =>
                      setOpenSection(
                        openSection === sec.key ? null : sec.key
                      )
                    }
                    aria-expanded={openSection === sec.key}
                  >
                    {sec.label}
                    <ChevronDown
                      size={16}
                      strokeWidth={2}
                      style={{
                        transition: "transform 0.2s",
                        transform:
                          openSection === sec.key
                            ? "rotate(180deg)"
                            : "none",
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {openSection === sec.key && (
                    <div className={s.infoContent}>{sec.render(product)}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
          {/* ── End product info ── */}
        </div>
      </div>
    </>
  );
}
