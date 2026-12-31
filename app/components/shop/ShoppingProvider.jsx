"use client";

/**
 * ShoppingProvider — Cart + Overlay state management.
 *
 * Uses React Context + useReducer.
 * Cart is persisted to localStorage (non-sensitive display data only).
 * Server validates all totals before any real payment.
 *
 * Live product pricing is fetched from /api/public/products on mount.
 * Coupon validation uses /api/user/coupon-preview (server-side).
 */

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useState,
  useCallback,
} from "react";
import { STOREFRONT_PRODUCTS } from "./data/demoProducts";

/* ─── Types ────────────────────────────────────────────────── */
export const OV = {
  NONE:          "NONE",
  FILTERS:       "FILTERS",
  QUICK_SHOP:    "QUICK_SHOP",
  PRODUCT:       "PRODUCT",
  CART:          "CART",
  CHECKOUT:      "CHECKOUT",
  CONFIRMATION:  "CONFIRMATION",
};

/* ─── Cart Reducer ──────────────────────────────────────────── */
function cartReducer(state, action) {
  switch (action.type) {
    case "ADD_ITEM": {
      const { product, sizeId, qty = 1 } = action.payload;
      const key = `${product.id}__${sizeId}`;
      const existing = state.items.find((i) => i.key === key);
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.key === key ? { ...i, qty: Math.min(i.qty + qty, 10) } : i
          ),
        };
      }
      return {
        ...state,
        items: [...state.items, { key, product, sizeId, qty }],
      };
    }

    case "REMOVE_ITEM":
      return { ...state, items: state.items.filter((i) => i.key !== action.payload.key) };

    case "UPDATE_QTY": {
      const { key, qty } = action.payload;
      if (qty < 1) return { ...state, items: state.items.filter((i) => i.key !== key) };
      return {
        ...state,
        items: state.items.map((i) => i.key === key ? { ...i, qty: Math.min(qty, 10) } : i),
      };
    }

    case "APPLY_COUPON":
      return { ...state, coupon: action.payload };

    case "REMOVE_COUPON":
      return { ...state, coupon: null };

    case "CLEAR_PURCHASED": {
      const keysToRemove = new Set(action.payload.keys);
      return {
        ...state,
        items: state.items.filter((i) => !keysToRemove.has(i.key)),
        coupon: null,
      };
    }

    case "SYNC_PRODUCTS": {
      const items = state.items.map(item=>{
        const product = action.payload.find(p=>p.id===item.product.id);
        if (!product?.available || !product.sizes.includes(item.sizeId))
          return {...item, product:{...item.product, available:false}};
        return {...item,product};
      });
      return {...state, items};
    }

    case "RESTORE":
      return action.payload;

    default:
      return state;
  }
}

const INITIAL_CART = { items: [], coupon: null };

/* ─── Computed helpers ─────────────────────────────────────── */
function computeTotals(items, coupon) {
  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  let discount = 0;
  if (coupon) {
    if (coupon.type === "percentage") {
      discount = Math.round(subtotal * coupon.value / 100);
      if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    } else if (coupon.type === "flat") {
      discount = Math.min(coupon.value, subtotal - 1);
    }
    discount = Math.max(0, discount);
  }
  const total = Math.max(0, subtotal - discount);
  return { subtotal, discount, total, count: items.reduce((s, i) => s + i.qty, 0) };
}

/* ─── Context ───────────────────────────────────────────────── */
export const ShoppingContext = createContext(null);


async function purchaseSession(signal) {
  const response = await fetch("/api/auth/me", {
    credentials: "same-origin", cache: "no-store", signal
  });
  if (response.status === 401) return false;
  if (!response.ok) throw Error("Session check failed");
  const data = await response.json();
  if (data?.authenticated === false) return false;
  if (data?.authenticated === true && data.user) return true;
  throw Error("Unexpected session response");
}

function PurchaseLoginDialog({ action, cancel, complete }) {
  const dialog = React.useRef(null);
  const request = React.useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [outside, setOutside] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      request.current?.abort();
      node.close();
    };
  }, []);

  const signIn = React.useCallback(async (event) => {
    event?.preventDefault();
    if (request.current) return;
    const ac = new AbortController();
    request.current = ac;
    const timer = setTimeout(() => ac.abort(), 20000);
    setBusy(true);
    setError("");
    try {
      if (event) {
        const form = new FormData(event.currentTarget);
        const response = await fetch("/api/auth/login", {
          method: "POST", credentials: "same-origin", signal: ac.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: String(form.get("email")).trim().toLowerCase(),
            password: form.get("password")
          })
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          setError(typeof data?.error === "string" ? data.error : "Sign in failed. Please try again.");
          return;
        }
      }
      if (await purchaseSession(ac.signal)) {
        if (!ac.signal.aborted) complete(action);
      } else {
        setError("Finish signing in, then try again.");
      }
    } catch {
      setError("Could not verify your login. Please try again.");
    } finally {
      clearTimeout(timer);
      request.current = null;
      setBusy(false);
    }
  }, [action, complete]);

  useEffect(() => {
    if (!outside) return;
    const check = () => { if (!document.hidden) signIn(); };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [outside, signIn]);

  const field = {border:"1px solid #7a908e", borderRadius:8, padding:12, width:"100%", fontSize:16, background:"#fff", color:"#032026"};
  const button = {minHeight:46, borderRadius:8, padding:"10px 14px", fontWeight:700, cursor:"pointer", background:"#05D4B5", color:"#032026"};
  return (
    <dialog ref={dialog} aria-labelledby="cr-login-title" onCancel={e => { e.preventDefault(); cancel(); }}
      style={{margin:"auto",width:"min(92vw,420px)",maxHeight:"90dvh",overflowY:"auto",padding:24,border:0,borderRadius:16,background:"#faf9f6",color:"#032026"}}>
      <style>{'dialog[aria-labelledby="cr-login-title"]::backdrop{background:rgba(3,32,38,.68)}'}</style>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <strong>ClosetRush</strong>
        <button type="button" aria-label="Close sign in" onClick={cancel} style={{width:44,height:44,fontSize:26,cursor:"pointer"}}>×</button>
      </div>
      <h2 id="cr-login-title" style={{fontSize:23,fontWeight:700,marginBottom:16}}>
        {action.kind === "add" ? "Sign in to add to bag" : "Sign in to check out"}
      </h2>
      <form onSubmit={signIn} style={{display:"grid",gap:12}}>
        <label>Email<input required type="email" name="email" autoComplete="username" style={field}/></label>
        <label>Password<input required type="password" name="password" autoComplete="current-password" style={field}/></label>
        {error && <p role="alert" style={{color:"#982b24"}}>{error}</p>}
        <button type="submit" disabled={busy} style={button}>{busy ? "Checking…" : "Sign in & continue"}</button>
        <a href="/api/auth/google" target="_blank" rel="noopener noreferrer" onClick={() => setOutside(true)}
          style={{...button,textAlign:"center",background:"#032026",color:"white"}}>Continue with Google ↗</a>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",textDecoration:"underline"}}>
          <a href="/signup" target="_blank" rel="noopener noreferrer" onClick={() => setOutside(true)}>Create account ↗</a>
          <a href="/login" target="_blank" rel="noopener noreferrer" onClick={() => setOutside(true)}>Forgot password? ↗</a>
        </div>
        {outside && <>
          <p>Return to this tab after signing in.</p>
          <button type="button" disabled={busy} onClick={() => signIn()} style={button}>Check my login</button>
        </>}
      </form>
    </dialog>
  );
}

export function ShoppingProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, INITIAL_CART);
  const [overlay, setOverlayState] = useState(OV.NONE);
  const [overlayData, setOverlayData] = useState(null);
  const [buyNowItem, setBuyNowItem] = useState(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState(1);
  const [checkoutData, setCheckoutData] = useState({});

  // Live products from API (null = not yet loaded)
  const [liveProducts, setLiveProducts] = useState(null);
  const [productsLoading, setProductsLoading] = useState(true);

  // Fetch live product pricing from API
  useEffect(() => {
    let cancelled = false;
    fetch("/api/public/products")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data?.products)) throw Error("Invalid catalogue");
        setLiveProducts(data.products);
      })
      .catch(() => { if (!cancelled) setLiveProducts([]); })
      .finally(() => { if (!cancelled) setProductsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Restore from localStorage after hydration
  useEffect(() => {
    try {
      const stored = localStorage.getItem("cr_cart_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.items)) {
          const validItems = parsed.items.filter(item =>
            typeof item?.product?.id==="string" && typeof item.sizeId==="string" &&
            Number.isSafeInteger(item.qty) && item.qty>0 && item.qty<=10 &&
            Number.isFinite(item.product.price) && Array.isArray(item.product.images));
          dispatch({
            type: "RESTORE",
            payload: { ...parsed, items: validItems, coupon: null },
          });
        }
      }
    } catch { /* corrupt stored data — ignore */ }
    setHydrated(true);
  }, []);

  // Persist to localStorage on change
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("cr_cart_v1", JSON.stringify(cart));
    } catch { /* storage full — ignore */ }
  }, [cart, hydrated]);

  // Lock body scroll when overlay is open
  useEffect(() => {
    if (overlay !== OV.NONE) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [overlay]);

  /* ─── Overlay helpers ─────────────────────────────────────── */
  function openOverlay(type, data = null) {
    setOverlayData(data);
    setOverlayState(type);
  }
  function closeOverlay() {
    if (buyNowItem) { removeCoupon(); setBuyNowItem(null); }
    setOverlayState(OV.NONE);
    setOverlayData(null);
  }
  function openCart() { if(buyNowItem) {removeCoupon();setBuyNowItem(null);} openOverlay(OV.CART); }
  function current(product, sizeId) {
    const p = catalogueProducts.find(x=>x.id===product?.id);
    return p?.available && !p.isComingSoon && (sizeId===undefined || p.sizes.includes(sizeId)) ? p : null;
  }
  function commitCheckout() {
    if (!cart.items.length || cart.items.some(i=>!current(i.product,i.sizeId))) {
      window.alert("Please review unavailable items in your bag before checkout.");
      return;
    }
    setBuyNowItem(null);
    setCheckoutStep(1);
    openOverlay(OV.CHECKOUT);
  }
  function commitBuyNow(product, sizeId, qty = 1) {
    const p=current(product,sizeId);
    if (!p || !sizeId || !Number.isSafeInteger(qty) || qty<1 || qty>10) return;
    removeCoupon();
    setBuyNowItem({key:p.id+"__"+sizeId, product:p, sizeId, qty});
    setCheckoutStep(1);
    openOverlay(OV.CHECKOUT);
  }
  function openProduct(product) {
    const p=current(product);
    if (p) openOverlay(OV.PRODUCT,p);
  }
  function openQuickShop(product) {
    const p=current(product);
    if (p) openOverlay(OV.QUICK_SHOP,p);
  }
  function commitAdd(product, sizeId, qty = 1) {
    const p=current(product,sizeId);
    if (!p || !sizeId || !Number.isSafeInteger(qty) || qty<1 || qty>10) return;
    dispatch({type:"ADD_ITEM",payload:{product:p,sizeId,qty}});
    openCart();
  }
  function removeFromCart(key) { dispatch({ type: "REMOVE_ITEM", payload: { key } }); }
  function updateQty(key, qty) { dispatch({ type: "UPDATE_QTY", payload: { key, qty } }); }

  /**
   * Apply coupon via server-side validation.
   * Uses /api/user/coupon-preview — does not consume usage count.
   */
  const applyCoupon = useCallback(async (code) => {
    if (!code?.trim()) {
      setCouponError("Please enter a coupon code.");
      return;
    }

    const source = overlay===OV.CHECKOUT && buyNowItem ? [buyNowItem] : cart.items;
    const items = source.map((item) => ({
      productId: item.product.id,
      sizeId:    item.sizeId,
      qty:       item.qty,
    }));

    if (items.length === 0) {
      setCouponError("Your cart is empty.");
      return;
    }

    setCouponLoading(true);
    setCouponError("");
    setCouponSuccess("");

    try {
      const res = await fetch("/api/user/coupon-preview", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ couponCode: code.trim(), items }),
      });
      const data = await res.json();

      if (!res.ok && res.status === 401) {
        setCouponError("Please log in to apply a coupon.");
        return;
      }

      if (!data.valid) {
        setCouponError(data.error || "Invalid coupon code.");
        return;
      }

      dispatch({
        type: "APPLY_COUPON",
        payload: {
          code:        data.couponCode,
          type:        data.discountType,
          value:       data.discountValue,
          maxDiscount: data.maxDiscount || null,
          discount:    data.discountRupees,
        },
      });
      setCouponSuccess(`${data.couponCode} applied — ₹${data.discountRupees.toLocaleString("en-IN")} off`);
      setCouponError("");
    } catch {
      setCouponError("Could not validate coupon. Please try again.");
    } finally {
      setCouponLoading(false);
    }
  }, [cart.items, overlay, buyNowItem]);

  function removeCoupon() {
    dispatch({ type: "REMOVE_COUPON" });
    setCouponInput("");
    setCouponError("");
    setCouponSuccess("");
  }

  function clearPurchased(keys) {
    dispatch({ type: "CLEAR_PURCHASED", payload: { keys } });
  }

  /**
   * Get the product list for display.
   * Merges live API pricing into the static product definitions.
   */
  const catalogueProducts = React.useMemo(() => {
    if (!liveProducts) return [];
    return liveProducts.filter(p=>p.isActive || p.isComingSoon).map(p=>{
      const base=STOREFRONT_PRODUCTS.find(x=>x.id===p.productId);
      const enabled=Boolean(p.available && p.isActive && !p.isComingSoon && Number.isSafeInteger(p.price) && p.price>0);
      return {
        ...base,...p,id:p.productId,hideFromStorefront:false,
        available:enabled, care:p.careInstructions || "",
        sizes:enabled?p.stockedSizes:(p.availableSizes || []),
        images:[p.primaryImage || base?.images?.[0],...(p.galleryImages || [])].filter(Boolean),
      };
    }).filter(p=>p.images.length);
  }, [liveProducts]);
  useEffect(()=>{
    if (liveProducts && hydrated) dispatch({type:"SYNC_PRODUCTS", payload:catalogueProducts});
  },[liveProducts,hydrated,catalogueProducts]);

  const totals = computeTotals(cart.items, cart.coupon);

  // Gate before any cart/coupon mutations. Never persist passwords or pending purchases.
  const [loginAction, setLoginAction] = useState(null);
  const activeAction = React.useRef(null);
  const finishRef = React.useRef(null);
  useEffect(() => () => {
    activeAction.current?.controller.abort();
    activeAction.current = null;
  }, []);

  function cancelLogin() {
    activeAction.current?.controller.abort();
    activeAction.current = null;
    setLoginAction(null);
  }

  const finishLogin = React.useCallback(action => {
    if (activeAction.current !== action) return;
    activeAction.current = null;
    setLoginAction(null);
    finishRef.current(action);
  }, []);

  React.useLayoutEffect(() => {
    finishRef.current = ({kind, id, sizeId, qty}) => {
      if (kind === "checkout") return commitCheckout();
      const p = current({id}, sizeId);
      if (!p) return window.alert("This item is no longer available. Please choose another.");
      if (kind === "add") commitAdd(p, sizeId, qty);
      else if (kind === "buy") commitBuyNow(p, sizeId, qty);
    };
  });

  async function requireLogin(kind, product, sizeId, qty) {
    if (activeAction.current) return;
    if (kind !== "checkout" && (!sizeId || !current(product, sizeId) ||
        !Number.isSafeInteger(qty) || qty < 1 || qty > 10)) return;
    const controller = new AbortController();
    const action = {kind, id:product?.id, sizeId, qty, controller};
    activeAction.current = action;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const ok = await purchaseSession(controller.signal);
      if (activeAction.current !== action) return;
      if (ok) finishLogin(action);
      else setLoginAction(action);
    } catch {
      if (activeAction.current === action) {
        activeAction.current = null;
        window.alert("Unable to verify your session. Please try again.");
      }
    } finally {
      clearTimeout(timer);
    }
  }

  function addToCart(product, sizeId, qty = 1) { return requireLogin("add", product, sizeId, qty); }
  function openBuyNow(product, sizeId, qty = 1) { return requireLogin("buy", product, sizeId, qty); }
  function openCheckout() { return requireLogin("checkout"); }

  const value = {
    // Cart
    cart, totals, addToCart, removeFromCart, updateQty,
    couponInput, setCouponInput, couponError, couponSuccess, couponLoading,
    applyCoupon, removeCoupon, clearPurchased,
    // Overlay
    overlay, overlayData, openOverlay, closeOverlay,
    openCart, openCheckout, openBuyNow, openProduct, openQuickShop,
    // Buy Now
    buyNowItem, setBuyNowItem,
    // Checkout
    checkoutStep, setCheckoutStep, checkoutData, setCheckoutData,
    // Live products
    liveProducts, catalogueProducts, productsLoading,
    // Misc
    hydrated,
  };

  return (
    <ShoppingContext.Provider value={value}>
      {children}
      {loginAction && <PurchaseLoginDialog action={loginAction} cancel={cancelLogin} complete={finishLogin} />}
    </ShoppingContext.Provider>
  );
}

export function useShopping() {
  const ctx = useContext(ShoppingContext);
  if (!ctx) throw new Error("useShopping must be used inside <ShoppingProvider>");
  return ctx;
}
