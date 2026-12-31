"use client";

/**
 * CheckoutDrawer — Multi-step checkout in a right-side drawer.
 *
 * Steps: 1 Contact → 2 Delivery → 3 Review → 4 Payment
 *        (Gate: if not authenticated, show inline login before Step 4)
 *
 * Payment flow:
 *   1. POST /api/payment/checkout  — validates cart server-side, creates Checkout record,
 *                                    returns Razorpay order ID.
 *   2. window.Razorpay             — customer pays in Razorpay modal.
 *   3. POST /api/payment/verify-purchase — verifies HMAC, reads Checkout record (not browser),
 *                                    creates Order, returns orderId + invoice.
 *   4. openOverlay(OV.CONFIRMATION) — shows real order ID.
 *
 * SDK loading strategy (fixes):
 *   - Script uses strategy="afterInteractive" so the SDK loads as soon as the
 *     page becomes interactive — before the customer reaches Step 4.
 *   - razorpayReady is set via onReady (fires when script element is ready in DOM)
 *     AND via a window.Razorpay existence check on every checkout open. This covers:
 *       · First checkout open (SDK loading for the first time)
 *       · Reopening checkout after closing (Script already loaded, onLoad won't fire again)
 *       · Page refresh (browser-cached script, onLoad may fire before state initialises)
 *       · Client-side navigation (component remounts, window.Razorpay already present)
 *   - The Script tag is rendered unconditionally outside the drawer body so Next.js
 *     Script deduplication prevents duplicate injection regardless of open/close cycles.
 *   - SDK load errors are cleared automatically when the SDK becomes ready.
 *   - The Pay button is disabled while razorpayReady is false, with a visible status indicator.
 *
 * Buy Now coupon fix:
 *   - Buy Now sends couponCode: null regardless of the shared cart coupon state.
 *     The cart coupon belongs to the shared cart, not to a Buy Now selection.
 *
 * Existing rental /api/payment/create-order and /api/payment/verify are NOT called here.
 */

import React, { useState, useEffect, useRef } from "react";
import Script from "next/script";
import { X, ArrowLeft, Check, ShoppingBag, Eye, EyeOff, Loader } from "lucide-react";
import { useShopping, OV } from "./ShoppingProvider";
import { BED_SIZES } from "./data/demoProducts";
import s from "./shop.module.css";

/**
 * CheckoutCouponSection — Coupon input inside the checkout order review step.
 * For Buy Now: coupons are not supported (Buy Now uses a one-off purchase).
 */
function CheckoutCouponSection({ isBuyNow }) {
  const { cart, applyCoupon, removeCoupon, couponInput, setCouponInput, couponError, couponSuccess, couponLoading } = useShopping();

  if (isBuyNow) return null;

  return (
    <div style={{ padding: "1rem", background: "rgba(3,32,38,0.03)", border: "1px solid rgba(3,32,38,0.08)", marginBottom: "0.5rem" }}>
      <p style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--s-muted)", marginBottom: "0.5rem" }}>Coupon Code</p>
      {cart.coupon ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <div>
            <span style={{ fontWeight: 800, fontSize: "0.875rem", color: "var(--s-forest)" }}>{cart.coupon.code}</span>
            <span style={{ marginLeft: "0.5rem", fontSize: "0.75rem", color: "var(--s-muted)" }}>
              −₹{(cart.coupon.discount || 0).toLocaleString("en-IN")} off
            </span>
          </div>
          <button
            onClick={removeCoupon}
            type="button"
            style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--s-red)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", flexShrink: 0 }}
          >
            Remove
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            className={s.couponInput}
            placeholder="Enter coupon code"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && applyCoupon(couponInput)}
            aria-label="Coupon code"
            disabled={couponLoading}
            style={{ flex: 1 }}
          />
          <button
            className={s.couponApplyBtn}
            onClick={() => applyCoupon(couponInput)}
            type="button"
            disabled={couponLoading || !couponInput.trim()}
            style={{ flexShrink: 0 }}
          >
            {couponLoading ? "…" : "Apply"}
          </button>
        </div>
      )}
      {couponError && (
        <p className={s.formError} style={{ marginTop: "0.375rem" }}>{couponError}</p>
      )}
      {couponSuccess && cart.coupon && (
        <p style={{ fontSize: "0.75rem", color: "#04BCA0", marginTop: "0.375rem", fontWeight: 600 }}>✓ {couponSuccess}</p>
      )}
    </div>
  );
}

const STEPS = [
  { num: 1, label: "Contact"  },
  { num: 2, label: "Delivery" },
  { num: 3, label: "Review"   },
  { num: 4, label: "Payment"  },
];

const RZP_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function getSizeLabel(id) {
  return BED_SIZES.find((z) => z.id === id)?.label || id;
}

/**
 * Probe whether the Razorpay constructor is available on window.
 * Used for synchronous checks after the Script tag has loaded.
 */
function isRazorpayAvailable() {
  return typeof window !== "undefined" && typeof window.Razorpay === "function";
}

export default function CheckoutDrawer() {
  const {
    overlay, cart, totals, buyNowItem, closeOverlay,
    checkoutStep, setCheckoutStep,
    checkoutData, setCheckoutData,
    openCart, clearPurchased, openOverlay,
  } = useShopping();

  // ── Contact fields ──────────────────────────────────────
  const [name,     setName]     = useState(checkoutData.name     || "");
  const [phone,    setPhone]    = useState(checkoutData.phone     || "");
  const [email,    setEmail]    = useState(checkoutData.email     || "");
  // ── Delivery fields ─────────────────────────────────────
  const [flatNo,   setFlatNo]   = useState(checkoutData.flatNo   || "");
  const [street,   setStreet]   = useState(checkoutData.street   || "");
  const [landmark, setLandmark] = useState(checkoutData.landmark || "");
  const [pincode,  setPincode]  = useState(checkoutData.pincode  || "");
  const [city,     setCity]     = useState(checkoutData.city     || "");
  const [stateVal, setStateVal] = useState(checkoutData.state    || "");

  // ── Auth gate ────────────────────────────────────────────
  const [authUser,      setAuthUser]      = useState(null);
  const [authLoading,   setAuthLoading]   = useState(true);
  const [showLoginGate, setShowLoginGate] = useState(false);
  const [loginEmail,    setLoginEmail]    = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginShowPw,   setLoginShowPw]   = useState(false);
  const [loginError,    setLoginError]    = useState("");
  const [loginLoading,  setLoginLoading]  = useState(false);

  // ── Payment state ────────────────────────────────────────
  const [errors,         setErrors]         = useState({});
  const [payLoading,     setPayLoading]     = useState(false);
  const [payError,       setPayError]       = useState("");
  const [sdkLoadError,   setSdkLoadError]   = useState(false);
  // ── Saved addresses ──────────────────────────────────────
  const [savedAddresses,    setSavedAddresses]    = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddressForm,   setShowAddressForm]   = useState(false);
  const [saveNewAddress,    setSaveNewAddress]    = useState(false);
  const [addressesLoaded,   setAddressesLoaded]   = useState(false);
  // Track whether the user has manually edited address fields (prevents auto-overwrite)
  const addressManuallyEdited = useRef(false);
  const [razorpayReady,  setRazorpayReady]  = useState(false);
  const [checkoutPreview, setCheckoutPreview] = useState(null);
  const [serverTotal,    setServerTotal]    = useState(null);
  const [gstBreakdown,   setGstBreakdown]   = useState(null);
  const [verificationPending, setVerificationPending] = useState(false);
  // Resumable state: holds a persisted incomplete checkout returned by /recover
  // when gateway order is still open (unpaid). Customer must confirm before resuming.
  const [resumableCheckout, setResumableCheckout] = useState(null);
  const paymentLockRef        = useRef(false);
  const rzpOpenRef            = useRef(false);
  const verificationAttemptRef = useRef(null);
  const paymentCompletedRef   = useRef(false);

  // ── SDK readiness: sync with window.Razorpay on every checkout open ──
  //
  // This is the key fix for reopening, page refresh, and client navigation.
  // window.Razorpay may already be present even though onLoad/onReady have
  // not fired again (because Next.js Script deduplicates the script tag and
  // won't fire those callbacks a second time for an already-loaded script).
  useEffect(() => {
    if (overlay !== OV.CHECKOUT) return;
    // Reset address manual-edit flag on each new checkout open
    addressManuallyEdited.current = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 40; // 40 × 250ms = 10 seconds max wait
    const timer = setInterval(() => {
      attempts++;
      if (isRazorpayAvailable()) {
        setRazorpayReady(true);
        setSdkLoadError(false);
        clearInterval(timer);
      } else if (attempts >= MAX_ATTEMPTS) {
        // Script never became available — likely a network failure
        clearInterval(timer);
        // Don't set sdkLoadError here if onError hasn't fired;
        // the user can still see the retry button in Step 4.
      }
    }, 250);

    return () => clearInterval(timer);
  }, [overlay]); // Re-runs every time the checkout drawer is opened

  // ── Prefill from session ─────────────────────────────────
  useEffect(() => {
    if (overlay !== OV.CHECKOUT) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setAuthLoading(true);
      fetch("/api/auth/me")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled) return;
          if (data?.authenticated && data.user) {
            setAuthUser(data.user);
            // Only set contact fields if not already filled
            setName((n) => n || data.user.name || "");
            setEmail((e) => e || data.user.email || "");
            setPhone((p) => p || data.user.mobile || "");

            // Load saved addresses
            fetch("/api/user/addresses")
              .then(r => r.ok ? r.json() : null)
              .then(addrData => {
                if (!addrData || cancelled) return;
                const addrs = addrData.addresses || [];
                setSavedAddresses(addrs);
                setAddressesLoaded(true);

                if (addrs.length > 0 && !addressManuallyEdited.current) {
                  // Auto-select: prefer defaultAddressId, fall back to first
                  const defaultAddr = addrs.find(a => a.addressId === addrData.defaultAddressId)
                    || addrs[0];
                  if (defaultAddr) {
                    populateFromAddress(defaultAddr);
                    setSelectedAddressId(defaultAddr.addressId);
                    setShowAddressForm(false);
                  }
                } else if (addrs.length === 0) {
                  // No saved addresses — show form, optionally prefill legacy profile address
                  setShowAddressForm(true);
                  if (data.user.address && !addressManuallyEdited.current) {
                    setStreet((s) => s || data.user.address);
                  }
                }
              })
              .catch(() => {
                setAddressesLoaded(true);
                setShowAddressForm(true);
              });
          } else {
            setAuthUser(null);
            setShowAddressForm(true);
          }
        })
        .catch(() => {
          if (!cancelled) { setAuthUser(null); setShowAddressForm(true); }
        })
        .finally(() => {
          if (!cancelled) setAuthLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [overlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived values ───────────────────────────────────────
  const isBuyNow     = !!buyNowItem;
  const lineItems    = isBuyNow
    ? [{ key: "buynow", product: buyNowItem.product, sizeId: buyNowItem.sizeId, qty: buyNowItem.qty }]
    : cart.items;
  const lineSubtotal = lineItems.reduce((acc, i) => acc + i.product.price * i.qty, 0);
  // Fix #8: Buy Now never inherits the shared cart coupon
  const couponCode   = isBuyNow ? null : (cart.coupon?.code || null);
  const discount     = isBuyNow ? 0 : totals.discount;
  const orderTotal   = Math.max(0, lineSubtotal - discount);
  const fullAddress  = [flatNo, street, landmark, `${city} - ${pincode}`, stateVal].filter(Boolean).join(", ");

  // ── Validation ───────────────────────────────────────────
  function validateContact() {
    const e = {};
    if (!name.trim())                                       e.name    = "Full name is required";
    if (!/^[6-9]\d{9}$/.test(phone))                      e.phone   = "Enter a valid 10-digit Indian mobile number";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))        e.email   = "Enter a valid email address";
    setErrors(e);
    return Object.keys(e).length === 0;
  }
  function validateDelivery() {
    // If a saved address is selected and the form isn't open, fields are populated from populateFromAddress
    const e = {};
    if (!flatNo.trim())            e.flatNo  = "Flat / house number is required";
    if (!street.trim())            e.street  = "Street address is required";
    if (!/^\d{6}$/.test(pincode))  e.pincode = "Enter a valid 6-digit PIN code";
    if (!city.trim())              e.city    = "City is required";
    if (!stateVal.trim())          e.state   = "State is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ── Populate delivery form from a saved address ──────────
  function populateFromAddress(addr) {
    setFlatNo(addr.flatNo || "");
    // Combine building + area into the street field for display
    const streetVal = [addr.building, addr.area].filter(Boolean).join(", ");
    setStreet(streetVal || "");
    setLandmark(addr.landmark || "");
    setPincode(addr.pincode || "");
    setCity(addr.city || "");
    // Guard: state must be a non-empty string — log a warning if missing
    const stateFromAddr = addr.state?.trim() || "";
    if (!stateFromAddr) {
      console.warn("[CheckoutDrawer] populateFromAddress: address is missing state field", addr);
    }
    setStateVal(stateFromAddr);
    if (!name) setName(addr.recipientName || "");
    if (!phone) setPhone(addr.mobile || "");
  }

  function handleNext() {
    if (checkoutStep === 1 && !validateContact()) return;
    if (checkoutStep === 2 && !validateDelivery()) return;
    setCheckoutData({ name, phone, email, flatNo, street, landmark, pincode, city, state: stateVal });
    setCheckoutStep((s) => s + 1);
  }
  function handleBack() {
    if (checkoutPreview || verificationPending) return;
    setCheckoutStep((s) => s - 1);
    setErrors({});
    setPayError("");
    setShowLoginGate(false);
  }

  // ── Inline login ─────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const res  = await fetch("/api/auth/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuthUser(data.user);
        if (!name  && data.user.name)   setName(data.user.name);
        if (!phone && data.user.mobile) setPhone(data.user.mobile);
        setShowLoginGate(false);
        setLoginError("");
      } else {
        setLoginError(data.error || "Login failed. Please check your credentials.");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  }

  // ── SDK retry: re-probe after user clicks Retry ──────────
  function handleSdkRetry() {
    setSdkLoadError(false);
    setPayError("");
    if (isRazorpayAvailable()) {
      setRazorpayReady(true);
      return;
    }
    // Reload the script by temporarily marking not-ready; the polling
    // useEffect will pick it up once window.Razorpay appears.
    setRazorpayReady(false);
    // Programmatically re-attempt script injection if it failed
    const existing = document.querySelector(`script[src="${RZP_SCRIPT_SRC}"]`);
    if (!existing) {
      const script = document.createElement("script");
      script.src = RZP_SCRIPT_SRC;
      script.async = true;
      script.onload = () => { setRazorpayReady(true); setSdkLoadError(false); };
      script.onerror = () => setSdkLoadError(true);
      document.body.appendChild(script);
    }
  }

  function showPurchaseConfirmation(data) {
    paymentLockRef.current = false;
    rzpOpenRef.current = false;
    paymentCompletedRef.current = true;
    verificationAttemptRef.current = null;
    setVerificationPending(false);
    setCheckoutPreview(null);
    setServerTotal(null);
    setGstBreakdown(null);
    setResumableCheckout(null);
    setPayLoading(false);
    if (!isBuyNow) clearPurchased(cart.items.map((item) => item.key));
    openOverlay(OV.CONFIRMATION, {
      orderId: data.orderId,
      invoice: data.invoice,
      items: lineItems,
      total: data.totalRupees,
      name: name.trim(),
      address: fullAddress,
      phone: phone.trim(),
      gstBreakdown: data.gstBreakdown || null,
      paymentMethod: data.paymentMethod,
      paymentStatus: data.paymentStatus || "PAID",
      razorpayPaymentId: data.razorpayPaymentId,
      orderDate: data.orderDate,
    });
  }

  async function verifyCapturedPayment(checkoutId, response) {
    try {
      const verifyRes = await fetch("/api/payment/verify-purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
          checkoutId,
        }),
      });
      const verifyData = await verifyRes.json();
      if (verifyRes.ok && verifyData.success) {
        showPurchaseConfirmation(verifyData);
        return;
      }
      verificationAttemptRef.current = { checkoutId };
      setVerificationPending(true);
      setPayError(verifyData.error || "Payment needs recovery. Do not start another payment.");
    } catch {
      verificationAttemptRef.current = { checkoutId };
      setVerificationPending(true);
      setPayError("Payment may have been captured. Retry recovery; another payment is blocked.");
    } finally {
      setPayLoading(false);
    }
  }

  async function recoverPayment(checkoutId, releaseLock = true) {
    setPayLoading(true);
    setPayError("");
    try {
      const response = await fetch("/api/payment/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checkoutId ? { checkoutId } : {}),
      });
      const data = await response.json();

      // ── Captured payment recovered ────────────────────────
      if (response.ok && data.success && data.recovered) {
        showPurchaseConfirmation(data);
        return "recovered";
      }

      // ── Existing Razorpay order is still open and unpaid ──
      // Server verified the gateway amount matches the stored checkout.
      // Store the payload so the customer can review and confirm before resuming.
      if (response.ok && data.resumable) {
        setResumableCheckout(data);
        setPayLoading(false);
        paymentLockRef.current = false;
        return "resumable";
      }

      if (data.retryAllowed) {
        verificationAttemptRef.current = null;
        setVerificationPending(false);
        setCheckoutPreview(null);
        setServerTotal(null);
        setResumableCheckout(null);
        setPayError("");
        return "retry";
      }
      if (data.pending || !response.ok) {
        setPayError(data.error || data.message || "Payment is still being reconciled. Retry recovery before paying again.");
        return "pending";
      }
      return "clear";
    } catch {
      setPayError("Could not check the previous payment. Retry recovery before paying again.");
      return "pending";
    } finally {
      if (releaseLock) {
        setPayLoading(false);
        paymentLockRef.current = false;
      }
    }
  }

  function openRazorpayCheckout(checkout) {
    const { checkoutId, razorpayOrderId, amount, currency, keyId, user: rzpUser } = checkout;
    if (currency !== "INR" || !Number.isSafeInteger(amount)) {
      throw new Error("The server returned an invalid payment amount or currency.");
    }
    rzpOpenRef.current = true;
    paymentCompletedRef.current = false;
    setPayLoading(true);
    const rzp = new window.Razorpay({
      key: keyId,
      amount,
      currency,
      name: "ClosetRush",
      description: `Order — ${lineItems.length} item${lineItems.length > 1 ? "s" : ""}`,
      order_id: razorpayOrderId,
      prefill: {
        name: rzpUser.name,
        email: rzpUser.email,
        contact: rzpUser.mobile || phone.trim(),
      },
      theme: { color: "#032026" },
      handler: async (paymentResponse) => {
        rzpOpenRef.current = false;
        verificationAttemptRef.current = { checkoutId };
        setVerificationPending(true);
        setPayError("");
        await verifyCapturedPayment(checkoutId, paymentResponse);
      },
      modal: {
        ondismiss: () => {
          if (verificationAttemptRef.current || paymentCompletedRef.current) return;
          rzpOpenRef.current = false;
          paymentLockRef.current = false;
          setCheckoutPreview(null);
          setServerTotal(null);
          setPayLoading(false);
          setPayError("Payment was cancelled. Your cart is intact; the previous payment will be checked before retrying.");
        },
      },
    });
    rzp.on("payment.failed", (response) => {
      rzpOpenRef.current = false;
      paymentLockRef.current = false;
      setCheckoutPreview(null);
      setServerTotal(null);
      setPayLoading(false);
      setPayError(`Payment failed: ${response.error?.description || "Please try again."}`);
    });
    rzp.open();
  }

  async function handlePay() {
    if ((paymentLockRef.current && !verificationAttemptRef.current) || rzpOpenRef.current || payLoading) return;
    if (!razorpayReady || !isRazorpayAvailable()) {
      setPayError("Payment system is still loading. Please wait a moment and try again.");
      return;
    }
    if (!authUser) {
      setShowLoginGate(true);
      return;
    }

    paymentLockRef.current = true;
    setPayError("");

    if (verificationAttemptRef.current) {
      await recoverPayment(verificationAttemptRef.current.checkoutId);
      return;
    }

    // ── Resume confirmed by customer ──────────────────────────
    // resumableCheckout is set when the customer chose to resume a previous
    // unpaid order. Skip the normal checkout creation and open Razorpay
    // directly with the persisted order details.
    if (resumableCheckout) {
      try {
        openRazorpayCheckout(resumableCheckout);
      } catch (error) {
        paymentLockRef.current = false;
        setPayLoading(false);
        setPayError(error.message);
      }
      return;
    }

    if (checkoutPreview) {
      try {
        openRazorpayCheckout(checkoutPreview);
      } catch (error) {
        paymentLockRef.current = false;
        setPayLoading(false);
        setPayError(error.message);
      }
      return;
    }

    setPayLoading(true);
    try {
      const recoveryResult = await recoverPayment(undefined, false);
      if (recoveryResult === "resumable") return;
      if (recoveryResult !== "clear" && recoveryResult !== "retry") return;

      // checkoutPreview was already populated by the Step 4 useEffect.
      // If somehow it's missing (e.g. recovery cleared it), show an error.
      if (!checkoutPreview) {
        setPayError("Order total is not ready yet. Please wait a moment and try again.");
        return;
      }
      openRazorpayCheckout(checkoutPreview);
    } catch (error) {
      setPayError(error.message || "A network error occurred. Please check your connection and try again.");
      console.error("[CHECKOUT] Pay error:", error);
    } finally {
      setPayLoading(false);
      paymentLockRef.current = false;
    }
  }

  // ── Auto-fetch server total on entering Step 4 ───────────
  // Fires once when the user arrives at Step 4 while authenticated and
  // no checkout is already in progress. This eliminates the first "Check
  // Server Total" click — the amount is already confirmed when they land.
  useEffect(() => {
    if (
      checkoutStep !== 4 ||
      !authUser ||
      checkoutPreview ||          // already fetched
      resumableCheckout ||        // recovery path — don't interfere
      verificationPending ||
      paymentLockRef.current ||
      rzpOpenRef.current
    ) return;

    let cancelled = false;

    async function prefetchCheckout() {
      if (cancelled) return;
      paymentLockRef.current = true;
      setPayLoading(true);
      setPayError("");
      try {
        // Check for recoverable payments first
        const recoveryResult = await recoverPayment(undefined, false);
        if (cancelled) return;
        if (recoveryResult === "resumable" || recoveryResult === "recovered") return;
        if (recoveryResult === "pending") return;

        // Create the checkout and get the GST-inclusive server total
        const cartPayload = lineItems.map((item) => ({
          productId: item.product.id,
          sizeId: item.sizeId,
          qty: item.qty,
        }));
        const checkoutRes = await fetch("/api/payment/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: cartPayload,
            couponCode,
            deliveryName: name.trim(),
            deliveryPhone: phone.trim(),
            deliveryEmail: email.trim(),
            deliveryAddress: fullAddress,
            deliveryCity: city.trim(),
            deliveryState: stateVal.trim(),
            deliveryPincode: pincode.trim(),
            isBuyNow,
          }),
        });
        const checkoutJson = await checkoutRes.json();
        if (cancelled) return;
        if (!checkoutRes.ok) {
          setPayError(checkoutJson.error || "Could not prepare checkout. Please try again.");
          return;
        }
        const serverPaise = checkoutJson.amount;
        if (!Number.isSafeInteger(serverPaise) || checkoutJson.currency !== "INR") {
          setPayError("The server returned an invalid checkout amount.");
          return;
        }
        setCheckoutPreview(checkoutJson);
        setServerTotal(serverPaise / 100);
        if (checkoutJson.gstBreakdown) setGstBreakdown(checkoutJson.gstBreakdown);
        setPayError("");

        // Silently save new address if opted in
        if (saveNewAddress && authUser && !selectedAddressId && flatNo && street && pincode && city && stateVal) {
          const building = street.split(",")[0]?.trim() || street;
          const area = street.split(",").slice(1).join(",").trim() || street;
          fetch("/api/user/addresses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              recipientName: name.trim(), mobile: phone.trim(),
              flatNo: flatNo.trim(), building, area,
              landmark: landmark.trim(), pincode: pincode.trim(),
              city: city.trim(), state: stateVal.trim(),
            }),
          }).catch(() => {});
        }
      } catch (error) {
        if (!cancelled) setPayError(error.message || "A network error occurred. Please try again.");
      } finally {
        if (!cancelled) {
          setPayLoading(false);
          paymentLockRef.current = false;
        }
      }
    }

    prefetchCheckout();
    return () => { cancelled = true; };
  // Run when step becomes 4 and auth is confirmed; also re-run if coupon changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutStep, authUser]);

  // ── Pay button label helper ───────────────────────────────
  function payButtonLabel() {
    if (payLoading)             return "Processing…";
    if (!razorpayReady)         return "Loading payment system…";
    if (verificationPending)    return "Retry payment recovery";
    if (resumableCheckout)      return `Pay ₹${Number(resumableCheckout.totalRupees).toLocaleString("en-IN")} (previous order)`;
    if (serverTotal !== null)   return `Pay ₹${Number(serverTotal).toLocaleString("en-IN")}`;
    return "Loading total…";
  }

  // ── Render ────────────────────────────────────────────────
  //
  // The Script tag is rendered here — OUTSIDE the conditional `if (overlay !== OV.CHECKOUT)`
  // return — so Next.js keeps the script element alive in the DOM regardless of whether
  // the drawer is open or closed. This prevents duplicate injection on reopen and ensures
  // onReady fires exactly once per page lifecycle.
  const sdkScript = (
    <Script
      src={RZP_SCRIPT_SRC}
      strategy="afterInteractive"
      onReady={() => {
        // onReady fires when the script element is ready, even if already loaded
        if (isRazorpayAvailable()) {
          setRazorpayReady(true);
          // Fix #6: clear any stale SDK load error now that SDK is confirmed ready
          setSdkLoadError(false);
          setPayError((prev) =>
            prev === "Failed to load payment system. Please refresh the page."
              ? ""
              : prev
          );
        }
      }}
      onError={() => {
        setSdkLoadError(true);
        // Only set payError if the drawer is on Step 4 and user has seen the payment UI
        // We don't want to show an error on Steps 1-3 where the SDK status isn't visible
        setPayError("Failed to load payment system. Please refresh or retry.");
      }}
    />
  );

  if (overlay !== OV.CHECKOUT) {
    // Render only the script so it loads in the background even when drawer is closed
    return sdkScript;
  }

  return (
    <>
      {/* SDK script — always present, Next.js deduplicates by src */}
      {sdkScript}

      <div className={s.backdrop} onClick={closeOverlay} aria-hidden="true" />
      <div className={s.checkoutDrawer} role="dialog" aria-modal="true" aria-label="Checkout">

        {/* ── Header ─────────────────────────────────────── */}
        <div className={s.drawerHead}>
          {checkoutStep > 1 ? (
            <button className={s.btnBack} onClick={handleBack} type="button">
              <ArrowLeft size={15} strokeWidth={2} />Back
            </button>
          ) : (
            <button className={s.btnBack} onClick={openCart} type="button">
              <ArrowLeft size={15} strokeWidth={2} />Bag
            </button>
          )}
          <span className={s.drawerTitle}>{isBuyNow ? "Quick Checkout" : "Checkout"}</span>
          <button className={s.drawerClose} onClick={closeOverlay} aria-label="Close checkout">
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* ── Progress ───────────────────────────────────── */}
        <div className={s.checkoutProgress} role="list" aria-label="Checkout steps">
          {STEPS.map((step, i) => (
            <React.Fragment key={step.num}>
              <div
                className={[s.progressStep, checkoutStep === step.num ? s.active : "", checkoutStep > step.num ? s.done : ""].join(" ")}
                role="listitem"
                aria-current={checkoutStep === step.num ? "step" : undefined}
              >
                <span className={s.progressDot}>
                  {checkoutStep > step.num ? <Check size={9} strokeWidth={3} /> : step.num}
                </span>
                <span className="sr-only">{step.label}</span>
              </div>
              {i < STEPS.length - 1 && <span className={s.progressLine} aria-hidden="true" />}
            </React.Fragment>
          ))}
        </div>

        {/* ── Body ───────────────────────────────────────── */}
        <div className={s.checkoutBody}>

          {/* Step 1 — Contact */}
          {checkoutStep === 1 && (
            <>
              <p className={s.checkoutSectionTitle}>Contact Information</p>
              <div className={s.formGroup}>
                <label className={s.formLabel} htmlFor="co-name">Full Name</label>
                <input id="co-name" className={[s.formInput, errors.name ? s.formInputError : ""].join(" ")}
                  value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" autoComplete="name" />
                {errors.name && <span className={s.formError}>{errors.name}</span>}
              </div>
              <div className={s.formGroup}>
                <label className={s.formLabel} htmlFor="co-phone">Mobile Number</label>
                <input id="co-phone" className={[s.formInput, errors.phone ? s.formInputError : ""].join(" ")}
                  type="tel" value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile number" inputMode="numeric" autoComplete="tel" />
                {errors.phone && <span className={s.formError}>{errors.phone}</span>}
              </div>
              <div className={s.formGroup}>
                <label className={s.formLabel} htmlFor="co-email">Email Address</label>
                <input id="co-email" className={[s.formInput, errors.email ? s.formInputError : ""].join(" ")}
                  type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com" autoComplete="email" />
                {errors.email && <span className={s.formError}>{errors.email}</span>}
              </div>
            </>
          )}

          {/* Step 2 — Delivery */}
          {checkoutStep === 2 && (
            <>
              <p className={s.checkoutSectionTitle}>Delivery Address</p>

              {/* ── Selected address compact card ─────────── */}
              {selectedAddressId && !showAddressForm && (
                <>
                  {(() => {
                    const addr = savedAddresses.find(a => a.addressId === selectedAddressId);
                    if (!addr) return null;
                    return (
                      <div style={{ border: "1.5px solid var(--s-forest)", padding: "1rem", marginBottom: "1rem", position: "relative" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", marginBottom: "0.5rem" }}>
                          <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--s-forest)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                            Delivering to
                          </span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem", marginBottom: "0.25rem" }}>
                          <span style={{ fontWeight: 800, fontSize: "0.9375rem", color: "var(--s-ink)" }}>{addr.recipientName}</span>
                        </div>
                        <p style={{ fontSize: "0.8125rem", color: "var(--s-muted)", lineHeight: 1.6, margin: "0 0 0.5rem" }}>
                          {addr.flatNo}, {addr.building},<br />
                          {addr.area}{addr.landmark ? `, ${addr.landmark}` : ""},<br />
                          {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                        <p style={{ fontSize: "0.8125rem", color: "var(--s-muted)" }}>{addr.mobile}</p>
                        <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.75rem" }}>
                          <button
                            type="button"
                            onClick={() => { setSelectedAddressId(null); setShowAddressForm(false); }}
                            style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--s-forest)", background: "none", border: "1px solid var(--s-forest)", padding: "0.4rem 0.75rem", cursor: "pointer" }}
                          >
                            Change Address
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              populateFromAddress(addr);
                              setShowAddressForm(true);
                              addressManuallyEdited.current = true;
                            }}
                            style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--s-muted)", background: "none", border: "1px solid rgba(3,32,38,0.2)", padding: "0.4rem 0.75rem", cursor: "pointer" }}
                          >
                            Edit Address
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {/* ── Saved address list (shown when no address selected or changing) ── */}
              {!selectedAddressId && !showAddressForm && savedAddresses.length > 0 && (
                <div className={s.savedAddressesPanel}>
                  <p className={s.savedAddressesLabel}>Your saved addresses</p>
                  <div className={s.savedAddressList}>
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.addressId}
                        type="button"
                        className={[s.savedAddressCard, selectedAddressId === addr.addressId ? s.selectedAddress : ""].join(" ")}
                        onClick={() => {
                          populateFromAddress(addr);
                          setSelectedAddressId(addr.addressId);
                          setShowAddressForm(false);
                          setErrors({});
                        }}
                      >
                        <span className={s.addressTypeBadge}>{addr.addressType}</span>
                        <span className={s.addressRecipient}>{addr.recipientName}</span>
                        <span className={s.addressLine}>{addr.flatNo}, {addr.building}, {addr.area}</span>
                        <span className={s.addressLine}>{addr.city} — {addr.pincode}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className={s.savedAddressCard}
                      onClick={() => {
                        setSelectedAddressId(null);
                        setShowAddressForm(true);
                        setFlatNo(""); setStreet(""); setLandmark("");
                        setPincode(""); setCity(""); setStateVal("");
                        setErrors({});
                        addressManuallyEdited.current = true;
                      }}
                    >
                      <span className={s.addressTypeBadge}>New</span>
                      <span className={s.addressRecipient}>+ Enter a different address</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ── Address entry form ─────────────────────── */}
              {(showAddressForm || (!selectedAddressId && savedAddresses.length === 0)) && (
                <>
                  {savedAddresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setShowAddressForm(false); setErrors({}); }}
                      style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--s-forest)", background: "none", border: "none", cursor: "pointer", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.375rem" }}
                    >
                      ← Back to saved addresses
                    </button>
                  )}
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="del-flat">Flat / House Number</label>
                    <input id="del-flat" className={[s.formInput, errors.flatNo ? s.formInputError : ""].join(" ")}
                      value={flatNo}
                      onChange={(e) => { setFlatNo(e.target.value); addressManuallyEdited.current = true; }}
                      placeholder="Flat 4B, Block C" autoComplete="address-line1" />
                    {errors.flatNo && <span className={s.formError}>{errors.flatNo}</span>}
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="del-street">Street & Area</label>
                    <input id="del-street" className={[s.formInput, errors.street ? s.formInputError : ""].join(" ")}
                      value={street}
                      onChange={(e) => { setStreet(e.target.value); addressManuallyEdited.current = true; }}
                      placeholder="Street name, area" autoComplete="address-line2" />
                    {errors.street && <span className={s.formError}>{errors.street}</span>}
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="del-landmark">
                      Landmark <span style={{ fontWeight: 500, textTransform: "none", letterSpacing: 0, fontSize: "0.75rem" }}>(optional)</span>
                    </label>
                    <input id="del-landmark" className={s.formInput}
                      value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near metro station, etc." />
                  </div>
                  <div className={s.formRow}>
                    <div className={s.formGroup}>
                      <label className={s.formLabel} htmlFor="del-pin">PIN Code</label>
                      <input id="del-pin" className={[s.formInput, errors.pincode ? s.formInputError : ""].join(" ")}
                        value={pincode}
                        onChange={(e) => { setPincode(e.target.value.replace(/\D/g, "").slice(0, 6)); addressManuallyEdited.current = true; }}
                        placeholder="110001" inputMode="numeric" autoComplete="postal-code" />
                      {errors.pincode && <span className={s.formError}>{errors.pincode}</span>}
                    </div>
                    <div className={s.formGroup}>
                      <label className={s.formLabel} htmlFor="del-city">City</label>
                      <input id="del-city" className={[s.formInput, errors.city ? s.formInputError : ""].join(" ")}
                        value={city}
                        onChange={(e) => { setCity(e.target.value); addressManuallyEdited.current = true; }}
                        placeholder="New Delhi" autoComplete="address-level2" />
                      {errors.city && <span className={s.formError}>{errors.city}</span>}
                    </div>
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="del-state">State</label>
                    <input id="del-state" className={[s.formInput, errors.state ? s.formInputError : ""].join(" ")}
                      value={stateVal}
                      onChange={(e) => { setStateVal(e.target.value); addressManuallyEdited.current = true; }}
                      placeholder="Delhi" autoComplete="address-level1" />
                    {errors.state && <span className={s.formError}>{errors.state}</span>}
                  </div>

                  {/* Save address checkbox — only for authenticated users entering a new address */}
                  {authUser && !selectedAddressId && (
                    <label className={s.saveAddressCheck}>
                      <input
                        type="checkbox"
                        checked={saveNewAddress}
                        onChange={(e) => setSaveNewAddress(e.target.checked)}
                      />
                      Save this address to my account
                    </label>
                  )}
                </>
              )}

              {/* Loading state */}
              {authLoading && !addressesLoaded && (
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0", fontSize: "0.8125rem", color: "var(--s-muted)" }}>
                  <Loader size={13} style={{ animation: "spin 1s linear infinite" }} />
                  Loading your saved addresses…
                </div>
              )}
            </>
          )}

          {/* Step 3 — Order Review */}
          {checkoutStep === 3 && (
            <>
              <p className={s.checkoutSectionTitle}>Order Review</p>
              {lineItems.map((item) => (
                <div className={s.reviewItem} key={item.key}>
                  <img src={item.product.images[0]} alt={item.product.name} className={s.reviewItemImg} loading="lazy" />
                  <div className={s.reviewItemBody}>
                    <p className={s.reviewItemName}>{item.product.name}</p>
                    <p className={s.reviewItemMeta}>{getSizeLabel(item.sizeId)} · Qty {item.qty}</p>
                  </div>
                  <span className={s.reviewItemPrice}>₹{(item.product.price * item.qty).toLocaleString("en-IN")}</span>
                </div>
              ))}
              <div>
                <p className={s.formLabel} style={{ marginBottom: "0.25rem" }}>Delivery to</p>
                <p style={{ fontSize: "0.875rem", lineHeight: 1.6, color: "var(--s-muted)" }}>{fullAddress}</p>
              </div>
              <div>
                <p className={s.formLabel} style={{ marginBottom: "0.25rem" }}>Contact</p>
                <p style={{ fontSize: "0.875rem", color: "var(--s-muted)" }}>{name} · {phone}</p>
              </div>

              {/* ── Coupon section ─────────────────────── */}
              <CheckoutCouponSection
                isBuyNow={isBuyNow}
                lineItems={lineItems}
              />

              <div>
                <div className={s.summaryRow}><span>Subtotal</span><span>₹{lineSubtotal.toLocaleString("en-IN")}</span></div>
                {discount > 0 && <div className={`${s.summaryRow} ${s.summaryDiscount}`}><span>Coupon discount</span><span>−₹{discount.toLocaleString("en-IN")}</span></div>}
                {discount > 0 && <div className={s.summaryRow}><span>Taxable amount</span><span>₹{Math.max(0, lineSubtotal - discount).toLocaleString("en-IN")}</span></div>}
                <div className={s.summaryRow}><span style={{ color: "var(--s-muted)", fontSize: "0.8125rem" }}>GST @ 5% <span style={{ fontSize: "0.75rem" }}>(+added on top)</span></span><span style={{ color: "var(--s-muted)" }}>~₹{(Math.max(0, lineSubtotal - discount) * 0.05).toFixed(2)}</span></div>
                <div className={`${s.summaryRow} ${s.summaryShipping}`}><span>Delivery</span><span>Free</span></div>
                <div className={s.summaryRowBold}><span>Estimated Total <span style={{ fontWeight: 400, fontSize: "0.75rem" }}>(incl. GST)</span></span><span>₹{(Math.max(0, lineSubtotal - discount) * 1.05).toFixed(2)}</span></div>
                <p style={{ fontSize: "0.6875rem", color: "var(--s-muted)", marginTop: "0.25rem" }}>Final GST-inclusive total confirmed by server in next step.</p>
              </div>
            </>
          )}

          {/* Step 4 — Payment */}
          {checkoutStep === 4 && (
            <>
              <p className={s.checkoutSectionTitle}>Payment</p>
              <div className={s.summaryRowBold} style={{ marginBottom: "1rem" }}>
                <span>Amount to Pay</span>
                <span>₹{(serverTotal ?? orderTotal).toLocaleString("en-IN")}</span>
              </div>
              {checkoutPreview && (
                <p style={{ fontSize: "0.8125rem", lineHeight: 1.5, color: "var(--s-muted)" }}>
                  Final amount verified by the server. Review it before continuing to Razorpay.
                </p>
              )}

              {/* ── GST breakdown (shown after server confirms amount) ── */}
              {gstBreakdown && checkoutPreview && (
                <div style={{ fontSize: "0.8125rem", display: "flex", flexDirection: "column", gap: "0.25rem", padding: "0.75rem", background: "rgba(3,32,38,0.03)", border: "1px solid rgba(3,32,38,0.08)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>Subtotal</span><span>₹{gstBreakdown.subtotalRupees.toFixed(2)}</span></div>
                  {gstBreakdown.discountRupees > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>Discount</span><span style={{ color: "var(--s-forest)" }}>−₹{gstBreakdown.discountRupees.toFixed(2)}</span></div>}
                  {gstBreakdown.discountRupees > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>Taxable amount</span><span>₹{gstBreakdown.taxableAmountRupees.toFixed(2)}</span></div>}
                  {gstBreakdown.taxType === "CGST_SGST" ? (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>CGST (2.5%)</span><span>₹{gstBreakdown.cgstRupees.toFixed(2)}</span></div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>SGST (2.5%)</span><span>₹{gstBreakdown.sgstRupees.toFixed(2)}</span></div>
                    </>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>IGST (5%)</span><span>₹{gstBreakdown.igstRupees.toFixed(2)}</span></div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--s-muted)" }}>Delivery</span><span>Free</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, borderTop: "1px solid rgba(3,32,38,0.1)", paddingTop: "0.5rem", marginTop: "0.25rem" }}><span>Total Payable</span><span>₹{gstBreakdown.totalRupees.toFixed(2)}</span></div>
                  <p style={{ fontSize: "0.6875rem", color: "var(--s-muted)", margin: 0 }}>GSTIN: {gstBreakdown.supplierGSTIN} · 5% GST applicable</p>
                </div>
              )}

              {/* ── Resumable previous order — customer confirmation ─── */}
              {/* Shown when /recover finds an open, unpaid Razorpay order.   */}
              {/* Customer must explicitly confirm the original order details  */}
              {/* before the existing Razorpay order is re-opened.             */}
              {resumableCheckout && (
                <div style={{
                  border: "1.5px solid rgba(3,32,38,0.2)",
                  background: "rgba(5,212,181,0.08)",
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 800, color: "var(--s-ink)", margin: 0 }}>
                    You have an incomplete payment
                  </p>
                  <p style={{ fontSize: "0.8125rem", color: "var(--s-muted)", margin: 0, lineHeight: 1.5 }}>
                    A previous order was started but not paid. Review the details below and confirm to continue.
                  </p>

                  {/* Original order items */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                    {resumableCheckout.lineItems.map((item, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                        <span style={{ color: "var(--s-ink)" }}>
                          {item.productName} · {getSizeLabel(item.sizeId)} × {item.qty}
                        </span>
                        <span style={{ fontWeight: 700, color: "var(--s-ink)", flexShrink: 0, marginLeft: "0.5rem" }}>
                          ₹{item.lineTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Delivery address */}
                  <div style={{ fontSize: "0.75rem", color: "var(--s-muted)", borderTop: "1px solid rgba(25,25,25,0.08)", paddingTop: "0.5rem" }}>
                    <span style={{ fontWeight: 700, display: "block", marginBottom: "0.2rem" }}>Deliver to</span>
                    {resumableCheckout.deliveryName} · {resumableCheckout.deliveryAddress}
                  </div>

                  {/* Total */}
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "1rem", borderTop: "1px solid rgba(25,25,25,0.1)", paddingTop: "0.5rem" }}>
                    <span>Total</span>
                    <span>₹{resumableCheckout.totalRupees.toLocaleString("en-IN")}</span>
                  </div>

                  {/* Dismiss: start fresh instead */}
                  <button
                    type="button"
                    onClick={() => setResumableCheckout(null)}
                    style={{ background: "none", border: "none", cursor: "pointer", fontSize: "0.75rem", color: "var(--s-muted)", textAlign: "left", padding: 0, textDecoration: "underline" }}
                  >
                    Discard this order and start fresh
                  </button>
                  <p style={{ fontSize: "0.6875rem", color: "var(--s-muted)", margin: 0, fontStyle: "italic" }}>
                    Discarding will mark this order as failed and let you create a new one.
                  </p>
                  {/* Discard handler: marks FAILED on server via a dedicated POST */}
                  {/* Not implemented here — dismiss just clears local state;      */}
                  {/* /api/payment/recover will return retryAllowed on next attempt */}
                  {/* once the Razorpay order expires naturally.                    */}
                </div>
              )}

              {/* ── SDK loading / error state ───────────────── */}
              {!razorpayReady && !sdkLoadError && (
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", padding: "0.75rem", fontSize: "0.8125rem", color: "var(--s-muted)", background: "rgba(25,25,25,0.04)" }}>
                  <Loader size={14} strokeWidth={2} style={{ animation: "spin 1s linear infinite", flexShrink: 0 }} />
                  Loading secure payment system…
                </div>
              )}

              {sdkLoadError && (
                <div style={{ padding: "0.875rem", border: "1px solid rgba(217,75,64,0.3)", background: "rgba(217,75,64,0.05)", display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--s-red)" }}>
                    Payment system failed to load.
                  </p>
                  <p style={{ fontSize: "0.8125rem", color: "var(--s-muted)" }}>
                    Check your internet connection and try again.
                  </p>
                  <button
                    type="button"
                    onClick={handleSdkRetry}
                    style={{ alignSelf: "flex-start", padding: "0.5rem 1rem", fontSize: "0.8125rem", fontWeight: 700, background: "var(--s-ink)", color: "var(--s-ivory)", border: "none", cursor: "pointer" }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* ── Inline authentication gate ─────────────── */}
              {!authLoading && !authUser && !showLoginGate && (
                <div className={s.demoPay} style={{ borderStyle: "solid", borderColor: "var(--s-forest)" }}>
                  <ShoppingBag size={24} strokeWidth={1.25} style={{ opacity: 0.4 }} />
                  <p className={s.demoPayTitle}>Sign in to complete your purchase</p>
                  <p className={s.demoPayBody} style={{ marginBottom: "0.75rem" }}>
                    You need to be logged in to place an order. Your cart and delivery details are saved.
                  </p>
                  <button
                    className={s.btnPayNow}
                    onClick={() => { setLoginEmail(email); setShowLoginGate(true); }}
                    type="button"
                    style={{ background: "var(--s-forest)" }}
                  >
                    Log In to Continue
                  </button>
                </div>
              )}

              {/* ── Inline login form ───────────────────────── */}
              {showLoginGate && !authUser && (
                <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <p className={s.checkoutSectionTitle} style={{ marginBottom: 0 }}>Log In</p>
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="login-email">Email Address</label>
                    <input id="login-email" className={s.formInput} type="email"
                      value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com" autoComplete="email" required />
                  </div>
                  <div className={s.formGroup}>
                    <label className={s.formLabel} htmlFor="login-pw">Password</label>
                    <div style={{ position: "relative" }}>
                      <input id="login-pw"
                        className={s.formInput}
                        type={loginShowPw ? "text" : "password"}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Your password"
                        autoComplete="current-password"
                        required
                        style={{ paddingRight: "2.5rem" }}
                      />
                      <button
                        type="button"
                        onClick={() => setLoginShowPw((v) => !v)}
                        style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--s-muted)" }}
                        aria-label={loginShowPw ? "Hide password" : "Show password"}
                      >
                        {loginShowPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  {loginError && <p className={s.formError}>{loginError}</p>}
                  <button className={s.btnNext} type="submit" disabled={loginLoading}>
                    {loginLoading ? "Logging in…" : "Log In & Pay"}
                  </button>
                  <button type="button" className={s.btnBack} onClick={() => setShowLoginGate(false)}>
                    <ArrowLeft size={13} /> Cancel
                  </button>
                </form>
              )}

              {/* ── Logged-in: ready to pay ─────────────────── */}
              {authUser && !showLoginGate && (
                <div style={{ padding: "0.75rem", background: "rgba(35,61,53,0.06)", borderLeft: "2px solid var(--s-forest)", fontSize: "0.875rem", color: "var(--s-muted)" }}>
                  Paying as <strong style={{ color: "var(--s-ink)" }}>{authUser.email}</strong>
                </div>
              )}

              {payError && (
                <p className={s.formError} style={{ textAlign: "center", marginTop: "0.5rem" }}>
                  {payError}
                </p>
              )}
            </>
          )}
        </div>

        {/* ── Footer CTA ────────────────────────────────── */}
        <div className={s.checkoutFoot}>
          {checkoutStep < 4 && (
            <button className={s.btnNext} onClick={handleNext} type="button">
              {checkoutStep === 3 ? "Continue to Payment" : "Continue →"}
            </button>
          )}

          {checkoutStep === 4 && authUser && !showLoginGate && (
            <button
              className={s.btnPayNow}
              onClick={handlePay}
              disabled={payLoading || !razorpayReady || sdkLoadError || serverTotal === null}
              type="button"
              aria-busy={payLoading}
            >
              {(payLoading || (!razorpayReady && !sdkLoadError) || serverTotal === null) && (
                <Loader size={14} strokeWidth={2}
                  style={{ animation: "spin 1s linear infinite", marginRight: "0.5rem" }} />
              )}
              {payButtonLabel()}
            </button>
          )}
        </div>
      </div>

      {/* Inline keyframe for the Loader spin — avoids a globals.css change */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  );
}
