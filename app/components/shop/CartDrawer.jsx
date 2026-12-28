"use client";
import React from "react";
import { X, ShoppingBag } from "lucide-react";
import { useShopping, OV } from "./ShoppingProvider";
import QtyControl from "./QtyControl";
import { BED_SIZES } from "./data/demoProducts";
import s from "./shop.module.css";

function getSizeLabel(sizeId) {
  return BED_SIZES.find((sz) => sz.id === sizeId)?.label || sizeId;
}

export default function CartDrawer() {
  const {
    overlay, cart, totals, closeOverlay, openCheckout,
    removeFromCart, updateQty,
    couponInput, setCouponInput, couponError, couponSuccess, couponLoading,
    applyCoupon, removeCoupon,
  } = useShopping();

  if (overlay !== OV.CART) return null;

  const hasItems = cart.items.length > 0;

  return (
    <>
      <div className={s.backdrop} onClick={closeOverlay} aria-hidden="true" />
      <div
        className={s.cartDrawer}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
      >
        {/* Header */}
        <div className={s.drawerHead}>
          <ShoppingBag size={18} strokeWidth={2} style={{ flexShrink: 0 }} />
          <span className={s.drawerTitle}>
            Your Bag {totals.count > 0 && `(${totals.count})`}
          </span>
          <button className={s.drawerClose} onClick={closeOverlay} aria-label="Close bag">
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className={s.drawerBody}>
          {!hasItems ? (
            <div className={s.emptyCart}>
              <ShoppingBag size={40} strokeWidth={1.25} style={{ opacity: 0.25 }} />
              <p className={s.emptyCartTitle}>Your comfort zone is waiting.</p>
              <p className={s.emptyCartSub}>Add a bedsheet set to your bag and start building your space.</p>
              <button className={s.emptyContinue} onClick={closeOverlay} type="button">
                Continue Shopping
              </button>
            </div>
          ) : (
            <>
              {/* Cart items */}
              {cart.items.map((item, i) => (
                <React.Fragment key={item.key}>
                  <div className={s.cartItem}>
                    <img
                      src={item.product.images[0]}
                      alt={item.product.name}
                      className={s.cartItemImg}
                      loading="lazy"
                    />
                    <div className={s.cartItemBody}>
                      <span className={s.cartItemCollection}>{item.product.collectionLabel}</span>
                      <span className={s.cartItemName}>{item.product.name}</span>
                      <span className={s.cartItemMeta}>Size: {getSizeLabel(item.sizeId)}</span>
                      <div className={s.cartItemFooter}>
                        <QtyControl
                          qty={item.qty}
                          min={0}
                          onChange={(q) => updateQty(item.key, q)}
                        />
                        <span className={s.cartItemPrice}>
                          ₹{(item.product.price * item.qty).toLocaleString("en-IN")}
                        </span>
                      </div>
                     
                    </div>
                  </div>
                  {i < cart.items.length - 1 && <hr className={s.cartDivider} />}
                </React.Fragment>
              ))}

              <hr className={s.cartDivider} />

              {/* Coupon */}
              <div className={s.couponWrap}>
                {cart.coupon ? (
                  <div className={s.couponApplied}>
                    <span>
                      {cart.coupon.code}
                    </span>
                    <button className={s.couponRemove} onClick={removeCoupon} type="button">Remove</button>
                  </div>
                ) : (
                  <div className={s.couponRow}>
                    <input
                      className={s.couponInput}
                      placeholder="Coupon code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && applyCoupon(couponInput)}
                      aria-label="Coupon code"
                      disabled={couponLoading}
                    />
                    <button
                      className={s.couponApplyBtn}
                      onClick={() => applyCoupon(couponInput)}
                      type="button"
                      disabled={couponLoading}
                    >
                      {couponLoading ? "…" : "Apply"}
                    </button>
                  </div>
                )}
                {couponError && <p className={`${s.couponMsg} ${s.couponErr}`}>{couponError}</p>}
                {couponSuccess && (
                  <p className={`${s.couponMsg} ${s.couponOk}`}>
                    ✓ {couponSuccess}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer summary + checkout */}
        {hasItems && (
          <div className={s.drawerFoot}>
            <div className={s.summaryRow}>
              <span>Subtotal</span>
              <span>₹{totals.subtotal.toLocaleString("en-IN")}</span>
            </div>
            {totals.discount > 0 && (
              <div className={`${s.summaryRow} ${s.summaryDiscount}`}>
                <span>Discount</span>
                <span>−₹{totals.discount.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className={`${s.summaryRow} ${s.summaryShipping}`}>
              <span>Shipping</span>
              <span>Calculated at checkout</span>
            </div>
            <div className={s.summaryRowBold}>
              <span>Estimated Total</span>
              <span>₹{totals.total.toLocaleString("en-IN")}</span>
            </div>
            <button className={s.btnCheckout} onClick={openCheckout} type="button">
              Proceed to Checkout →
            </button>
            <button
              className={s.emptyContinue}
              onClick={closeOverlay}
              type="button"
              style={{ width: "100%", textAlign: "center", border: "none", padding: "0.5rem" }}
            >
              Continue Shopping
            </button>
          </div>
        )}
      </div>
    </>
  );
}
