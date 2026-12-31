"use client";
// import { productImagePath } from "@/lib/d2cDisplay";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import ReturnsTab from "../components/dashboard/returns/ReturnsTab";
import AddressBook from "../components/dashboard/AddressBook";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileText,
  House,
  LoaderCircle,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Phone,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import InstallPWA from "../components/InstallPWA";
import PushNotificationManager from "../components/PushNotificationManager";
import styles from "./dashboard.module.css";

function getOrderImage(item, products = []) {
  if (!item) return null;

  const product = products.find(
    (p) =>
      p.productId === item.productId ||
      (p.name && item.productName &&
        p.name.trim().toLowerCase() ===
        item.productName.trim().toLowerCase())
  );

  if (product?.primaryImage) {
    return product.primaryImage;
  }

  return item.primaryImage || item.productImage || item.image || null;
}

const formatDate = (value) => {
  if (!value) return "Date not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not recorded"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

const formatMoney = (value) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value));
};

const collectionName = (collection) => {
  if (!collection) return "Collection not recorded";
  const normalized = String(collection).toLowerCase();
  if (normalized === "anime" || normalized === "the anime edit") return "The Anime Edit";
  if (normalized === "classic" || normalized === "the classic edit") return "The Classic Edit";
  return collection;
};

const getLineItems = (order) => {
  if (Array.isArray(order.lineItems) && order.lineItems.length) return order.lineItems;
  return [{
    productName: order.bundleName || "Purchase details unavailable",
    collection: "",
    sizeId: "",
    qty: 1,
    unitPriceRupees: null,
    lineTotalRupees: null,
  }];
};

const getPaidAmount = (order) =>
  order.totalAmount ?? order.finalPrice ?? order.invoice?.total ?? null;

const getPaymentLabel = (order) => {
  const status = String(order.paymentStatus || "").toUpperCase();
  if (status === "CAPTURED") return "Paid";
  if (status === "AUTHORIZED") return "Authorized";
  if (status === "FAILED") return "Failed";
  if (status === "PENDING") return "Pending";
  return "Not recorded";
};

const getFulfillment = (order) => {
  const orderStatus = String(order.status || "").toUpperCase();
  const dispatchStatus = String(order.dispatchStatus || "").toUpperCase();
  if (["CANCELLED", "RETURNED", "REFUNDED"].includes(orderStatus)) {
    return { label: orderStatus[0] + orderStatus.slice(1).toLowerCase(), state: orderStatus.toLowerCase() };
  }
  if (orderStatus === "DELIVERED" || dispatchStatus === "DELIVERED") {
    return { label: "Delivered", state: "delivered" };
  }
  if (dispatchStatus === "OUT_FOR_DELIVERY") {
    return { label: "Out for delivery", state: "shipped" };
  }
  if (
    order.dispatchedAt ||
    dispatchStatus === "DISPATCHED" ||
    ["SHIPPED", "IN_TRANSIT"].includes(dispatchStatus)
  ) {
    return { label: "Dispatched", state: "shipped" };
  }
  if (["PACKED", "READY_TO_DISPATCH"].includes(dispatchStatus)) {
    return { label: "Packed", state: "packed" };
  }
  if (dispatchStatus === "PROCESSING") {
    return { label: "Processing", state: "confirmed" };
  }
  if (["ACTIVE", "PENDING"].includes(orderStatus) || dispatchStatus === "PENDING") {
    return { label: "Order confirmed", state: "confirmed" };
  }
  return { label: "Status not recorded", state: "unknown" };
};

const getInvoiceNumber = (order) => order.invoice?.number || order.invoiceNumber || "";

const navItems = [
  { id: "overview", label: "Overview", icon: House },
  { id: "orders", label: "My Orders", icon: Package },
  { id: "addresses", label: "Saved Addresses", icon: MapPin },
  { id: "invoices", label: "My Invoices", icon: FileText },
  { id: "returns", label: "Returns & Refunds", icon: RotateCcw },
  { id: "profile", label: "My Profile", icon: UserRound },
  { id: "support", label: "Help & Support", icon: CircleHelp },
];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);

useEffect(() => {
  const loadProducts = async () => {
    try {
      const response = await fetch("/api/public/products", {
        cache: "no-store",
      });

      const data = await response.json();

      if (data.success && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch (error) {
      console.error("Failed to load products:", error);
    }
  };

  loadProducts();
}, []);
  const [stats, setStats] = useState({ purchaseOrders: 0, inProgress: 0, delivered: 0, legacyRentalCount: 0 });
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotalPages, setOrderTotalPages] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [rentalOrders, setRentalOrders] = useState([]);
  const [rentalPage, setRentalPage] = useState(1);
  const [rentalTotalPages, setRentalTotalPages] = useState(0);
  const [rentalLoading, setRentalLoading] = useState(false);
  const [rentalError, setRentalError] = useState("");
  const [rentalActionLoading, setRentalActionLoading] = useState(false);
  const [rentalActionMessage, setRentalActionMessage] = useState("");
  const [rentalActionError, setRentalActionError] = useState("");
  const [pauseEditorOpen, setPauseEditorOpen] = useState(false);
  const [pauseDuration, setPauseDuration] = useState("1 week");
  const [pauseAction, setPauseAction] = useState("hold");
  const [tickets, setTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState("");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketPriority, setTicketPriority] = useState("MEDIUM");
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketMessage, setTicketMessage] = useState("");
  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    mobile: "",
    address: "",
    city: "",
    pincode: "",
    accountType: "Individual User",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [addressEditorOpen, setAddressEditorOpen] = useState(false);
  const [profileDeleting, setProfileDeleting] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

  const fetchOrders = useCallback(async (page = 1) => {
    setOrdersLoading(true);
    setOrdersError("");
    try {
      const response = await fetch(`/api/user/orders?type=BUY&page=${page}`);
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) router.replace("/login?redirect=dashboard");
        throw new Error(data.error || "Your orders could not be loaded.");
      }
      setOrders(data.orders || []);
      setStats(data.stats || { purchaseOrders: 0, inProgress: 0, delivered: 0, legacyRentalCount: 0 });
      setOrderPage(data.page || page);
      setOrderTotalPages(data.totalPages || 0);
    } catch (error) {
      setOrdersError(error.message || "Your orders could not be loaded. Please try again.");
    } finally {
      setOrdersLoading(false);
    }
  }, [router]);

  const fetchDashboard = useCallback(async () => {
    try {
      const [profileResponse, ordersResponse] = await Promise.all([
        fetch("/api/user/profile"),
        fetch("/api/user/orders?type=BUY&page=1"),
      ]);
      setDashboardError("");
      if (profileResponse.status === 401 || ordersResponse.status === 401) {
        router.replace("/login?redirect=dashboard");
        return;
      }
      const [profileData, ordersData] = await Promise.all([
        profileResponse.json(),
        ordersResponse.json(),
      ]);
      if (!profileResponse.ok) throw new Error(profileData.error || "Your account could not be loaded.");
      if (!ordersResponse.ok) throw new Error(ordersData.error || "Your orders could not be loaded.");

      setUser(profileData.user);
      setProfileForm({
        name: profileData.user.name || "",
        email: profileData.user.email || "",
        mobile: profileData.user.mobile || "",
        address: profileData.user.address || "",
        city: profileData.user.city || "",
        pincode: profileData.user.pincode || "",
        accountType: profileData.user.accountType || "Individual User",
      });
      setOrders(ordersData.orders || []);
      setStats(ordersData.stats || { purchaseOrders: 0, inProgress: 0, delivered: 0, legacyRentalCount: 0 });
      setOrderPage(ordersData.page || 1);
      setOrderTotalPages(ordersData.totalPages || 0);

      if (!profileData.user.mobile) router.replace("/onboarding");
    } catch (error) {
      setDashboardError(error.message || "We could not load your account. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  const fetchRentals = useCallback(async (page = 1) => {
    await Promise.resolve();
    setRentalLoading(true);
    setRentalError("");
    try {
      const response = await fetch(`/api/user/orders?type=RENT&page=${page}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Legacy rental history could not be loaded.");
      setRentalOrders(data.orders || []);
      setRentalPage(data.page || page);
      setRentalTotalPages(data.totalPages || 0);
    } catch (error) {
      setRentalError(error.message || "Legacy rental history could not be loaded.");
    } finally {
      setRentalLoading(false);
    }
  }, []);

  const fetchTickets = useCallback(async () => {
    await Promise.resolve();
    setTicketsLoading(true);
    setTicketsError("");
    try {
      const response = await fetch("/api/user/support");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Support requests could not be loaded.");
      setTickets(data.tickets || []);
    } catch (error) {
      setTicketsError(error.message || "Support requests could not be loaded.");
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  const fetchAddresses = useCallback(async () => {
    setAddressesLoading(true);
    try {
      const res = await fetch("/api/user/addresses");
      const data = await res.json();
      if (res.ok) setAddresses(data.addresses || []);
    } catch {}
    finally { setAddressesLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchDashboard(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchDashboard]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activeTab === "support") void fetchTickets();
      if (activeTab === "legacy-rentals") void fetchRentals(rentalPage);
      if (activeTab === "addresses") void fetchAddresses();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, fetchAddresses, fetchRentals, fetchTickets, rentalPage]);

  const hasLegacyRentals = stats.legacyRentalCount > 0 ||
    (user?.selectedPlan?.orderType === "RENT" && Boolean(user?.selectedPlan?.planName));

  const addressText = useMemo(
    () => [user?.address, user?.city, user?.pincode].filter(Boolean).join(", "),
    [user]
  );

  const chooseTab = (tab) => {
    setActiveTab(tab);
    setProfileMessage("");
    setProfileError("");
    setTicketMessage("");
    setTicketsError("");
    if (tab === "orders" || tab === "invoices") fetchOrders(orderPage);
  };

  const updateProfile = async (event, successMessage) => {
    event?.preventDefault();
    setProfileError("");
    setProfileMessage("");
    setProfileSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileForm.name,
          email: profileForm.email,
          mobile: profileForm.mobile,
          accountType: profileForm.accountType,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your details could not be saved.");
      setUser(data.user);
      setProfileForm((previous) => ({
        ...previous,
        name: data.user.name || "",
        email: data.user.email || "",
        mobile: data.user.mobile || "",
      }));
      setProfileMessage(successMessage);
    } catch (error) {
      setProfileError(error.message || "Your details could not be saved.");
    } finally {
      setProfileSaving(false);
    }
  };

  const removeAddress = async () => {
    if (!window.confirm("Remove this saved delivery address?")) return;
    const clearedForm = { ...profileForm, address: "", city: "", pincode: "" };
    setProfileError("");
    setProfileMessage("");
    setProfileSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clearedForm),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The address could not be removed.");
      setUser(data.user);
      setProfileForm(clearedForm);
      setAddressEditorOpen(false);
      setProfileMessage("Address removed.");
    } catch (error) {
      setProfileError(error.message || "The address could not be removed.");
    } finally {
      setProfileSaving(false);
    }
  };

  const createTicket = async (event) => {
    event.preventDefault();
    setTicketMessage("");
    setTicketsError("");
    if (!ticketSubject.trim()) {
      setTicketsError("Describe the issue so our team can help.");
      return;
    }
    setTicketSubmitting(true);
    try {
      const response = await fetch("/api/user/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: ticketSubject.trim(), priority: ticketPriority }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your support request could not be sent.");
      setTicketSubject("");
      setTicketMessage("Your support request has been sent.");
      await fetchTickets();
    } catch (error) {
      setTicketsError(error.message || "Your support request could not be sent.");
    } finally {
      setTicketSubmitting(false);
    }
  };

  const signOut = async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign out failed. Please try again.");
      router.push("/");
      router.refresh();
    } catch (error) {
      setDashboardError(error.message);
    }
  };

  const deleteAccount = async () => {
    if (!window.confirm("Permanently delete your ClosetRush account? This cannot be undone.")) return;
    setProfileDeleting(true);
    setProfileError("");
    try {
      const response = await fetch("/api/user/profile", { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your account could not be deleted.");
      window.location.assign("/");
    } catch (error) {
      setProfileError(error.message || "Your account could not be deleted.");
    } finally {
      setProfileDeleting(false);
    }
  };

  const updateLegacyRental = async (endpoint, body, successMessage) => {
    if (user?.selectedPlan?.orderType === "BUY") return;
    setRentalActionLoading(true);
    setRentalActionError("");
    setRentalActionMessage("");
    try {
      const response = await fetch(`/api/user/${endpoint}`, {
        method: "POST",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The rental service could not be updated.");
      if (data.user) setUser((current) => ({ ...current, ...data.user }));
      setPauseEditorOpen(false);
      setRentalActionMessage(successMessage);
      await fetchRentals(rentalPage);
    } catch (error) {
      setRentalActionError(error.message || "The rental service could not be updated.");
    } finally {
      setRentalActionLoading(false);
    }
  };

  const cancelLegacyRental = () => {
    if (user?.selectedPlan?.orderType === "BUY") return;
    if (!window.confirm("Cancel this existing rental service? This will not affect one-time purchase orders.")) return;
    updateLegacyRental("cancel-plan", null, "Your rental cancellation request has been recorded.");
  };

  const requestOrderHelp = (order) => {
    setTicketSubject(`Order ${order.bundleOrderId}: `);
    setSelectedOrder(null);
    chooseTab("support");
  };

  const renderPager = (page, totalPages, onPageChange) => totalPages > 1 && (
    <div className={styles.pager}>
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft size={16} /> Previous
      </button>
      <span>Page {page} of {totalPages}</span>
      <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        Next <ChevronRight size={16} />
      </button>
    </div>
  );

  const renderOrderCard = (order) => {
    const items = getLineItems(order);
    const firstItem = items[0];
    const fulfillment = getFulfillment(order);
   const image = getOrderImage(firstItem, products);
    const invoiceNumber = getInvoiceNumber(order);
    return (
      <article className={styles.orderCard} key={order._id}>
       <div className={styles.orderImage}>
  {image ? (
    <img
      src={image}
      alt={firstItem.productName || "Bedding set"}
      width={72}
      height={78}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
      }}
    />
  ) : (
    <ShoppingBag
      size={26}
      strokeWidth={1.4}
      aria-hidden="true"
    />
  )}
</div>
        <div className={styles.orderMain}>
          <div className={styles.orderMeta}>
            <span>{order.bundleOrderId}</span>
            <span>{formatDate(order.createdAt || order.startDate)}</span>
          </div>
          <h3>{firstItem.productName || order.bundleName}</h3>
          <p className={styles.orderDescription}>
            {collectionName(firstItem.collection)}
            {firstItem.sizeId ? ` · ${String(firstItem.sizeId).toUpperCase()} bed` : ""}
            {` · Qty ${firstItem.qty || 1}`}
            {items.length > 1 ? ` · +${items.length - 1} more item${items.length > 2 ? "s" : ""}` : ""}
          </p>
          <div className={styles.orderPills}>
            <span className={`${styles.statusPill} ${styles[fulfillment.state]}`}>{fulfillment.label}</span>
            <span className={styles.paymentPill}>Payment · {getPaymentLabel(order)}</span>
          </div>
        </div>
        <div className={styles.orderActions}>
          <span className={styles.orderTotal}>{formatMoney(getPaidAmount(order))}</span>
          <button type="button" className={styles.textButton} onClick={() => setSelectedOrder(order)}>
            View order <ArrowRight size={15} />
          </button>
          {invoiceNumber && (
            <a className={styles.textButton} href={`/api/user/quote/pdf?orderId=${encodeURIComponent(order._id)}`}>
              <ArrowDownToLine size={15} /> Invoice
            </a>
          )}
        </div>
      </article>
    );
  };

  if (loading) {
    return (
      <>
        <Navbar forceSolid />
        <main className={styles.loadingPage} aria-live="polite">
          <LoaderCircle className={styles.spinner} size={26} />
          <p>Opening your account…</p>
        </main>
        <Footer showWaitlist={false} />
      </>
    );
  }

  if (dashboardError && !user) {
    return (
      <>
        <Navbar forceSolid />
        <main className={styles.loadingPage}>
          <AlertCircle size={28} />
          <p>{dashboardError}</p>
          <button type="button" className={styles.primaryButton} onClick={() => { setLoading(true); fetchDashboard(); }}>Try again</button>
        </main>
        <Footer showWaitlist={false} />
      </>
    );
  }

  const visibleNav = hasLegacyRentals
    ? [...navItems.slice(0, 2), { id: "legacy-rentals", label: "Legacy Rentals", icon: RotateCcw }, ...navItems.slice(2)]
    : navItems;
  const addressCard = addressText || "";

  return (
    <>
      <Navbar forceSolid />
      <main className={styles.dashboard}>
        <header className={styles.accountHeader}>
          <div className={styles.accountHeaderInner}>
            <div>
              <p className={styles.eyebrow}>YOUR ACCOUNT</p>
              <h1>Hello, {user?.name?.trim().split(/\s+/)[0] || "there"}.</h1>
              <p className={styles.headerMessage}>Your favourite place to slow down and settle in.</p>
            </div>
            <div className={styles.headerIdentity}>
              <span className={styles.avatar}>{user?.name?.charAt(0)?.toUpperCase() || "C"}</span>
              <span><strong>{user?.name}</strong><small>{user?.email}</small></span>
            </div>
          </div>
        </header>

        {dashboardError && (
          <div className={styles.inlineError} role="alert">
            <AlertCircle size={17} /> {dashboardError}
            <button type="button" onClick={() => setDashboardError("")} aria-label="Dismiss error"><X size={16} /></button>
          </div>
        )}

        <div className={styles.mobileNav}>
          <label htmlFor="account-section">Account section</label>
          <select id="account-section" value={activeTab} onChange={(event) => event.target.value === "signout" ? signOut() : chooseTab(event.target.value)}>
            {visibleNav.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            <option value="signout">Sign out</option>
          </select>
        </div>

        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label="Account navigation">
            <nav className={styles.sideNav}>
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    className={`${styles.navItem} ${activeTab === item.id ? styles.navActive : ""}`}
                    key={item.id}
                    type="button"
                    onClick={() => chooseTab(item.id)}
                    aria-current={activeTab === item.id ? "page" : undefined}
                  >
                    <Icon size={17} strokeWidth={1.7} /> {item.label}
                  </button>
                );
              })}
              <button className={styles.navItem} type="button" onClick={signOut}>
                <LogOut size={17} strokeWidth={1.7} /> Sign Out
              </button>
            </nav>
            <div className={styles.accountTools}>
              <p className={styles.eyebrow}>ACCOUNT TOOLS</p>
              <InstallPWA />
              <PushNotificationManager />
            </div>
          </aside>

          <section className={styles.content} aria-live="polite">
            {activeTab === "overview" && (
              <div className={styles.sectionStack}>
                <div className={styles.sectionIntro}>
                  <p className={styles.eyebrow}>A LITTLE SPACE, JUST FOR YOU</p>
                  <h2>Your account, at a glance.</h2>
                  <p>Everything you love, and every order, all in one place.</p>
                </div>

                <div className={styles.statGrid}>
                  <StatCard label="Purchases" value={stats.purchaseOrders} icon={ShoppingBag} />
                  <StatCard label="In progress" value={stats.inProgress} icon={Truck} />
                  <StatCard label="Delivered" value={stats.delivered} icon={CheckCircle2} />
                  <button className={styles.statCard} type="button" onClick={() => chooseTab("returns")}>
                    <span className={styles.statIcon}><RotateCcw size={18} /></span>
                    <span className={styles.statLabel}>Returns & refunds</span>
                    <strong className={styles.statLink}>Get support <ArrowRight size={15} /></strong>
                  </button>
                </div>

                {stats.purchaseOrders === 0 ? (
                  <div className={styles.emptyState}>
                    <span className={styles.emptyMark}><House size={27} strokeWidth={1.4} /></span>
                    <p className={styles.eyebrow}>A FRESH START</p>
                    <h3>Your next favourite set is out there.</h3>
                    <p>When you place an order, its details and delivery progress will live here.</p>
                    <Link href="/shop" className={styles.primaryButton}>Explore collections <ArrowRight size={16} /></Link>
                  </div>
                ) : (
                  <>
                    <div className={styles.blockHeading}>
                      <div><p className={styles.eyebrow}>RECENT ACTIVITY</p><h3>Recent orders</h3></div>
                      <button className={styles.textButton} type="button" onClick={() => chooseTab("orders")}>All orders <ArrowRight size={15} /></button>
                    </div>
                    {ordersLoading ? <LoadingMessage label="Loading recent orders…" /> :
                      ordersError ? <ErrorMessage message={ordersError} onRetry={() => fetchOrders(orderPage)} /> :
                        <div className={styles.orderList}>{orders.slice(0, 3).map(renderOrderCard)}</div>}
                    {orders[0] && (
                      <div className={styles.progressCard}>
                        <div className={styles.progressHeading}>
                          <div><p className={styles.eyebrow}>ORDER PROGRESS</p><h3>{orders[0].bundleOrderId}</h3></div>
                          <span className={`${styles.statusPill} ${styles[getFulfillment(orders[0]).state]}`}>
                            {getFulfillment(orders[0]).label}
                          </span>
                        </div>
                        <OrderTimeline order={orders[0]} />
                        <button type="button" className={styles.textButton} onClick={() => setSelectedOrder(orders[0])}>Order details <ArrowRight size={15} /></button>
                      </div>
                    )}
                  </>
                )}

                <div className={styles.overviewLower}>
                  <div className={styles.addressSummary}>
                    <div className={styles.blockHeading}>
                      <div><p className={styles.eyebrow}>DELIVERY</p><h3>Saved address</h3></div>
                      <button className={styles.iconButton} type="button" onClick={() => chooseTab("addresses")} aria-label="Edit saved address"><Pencil size={16} /></button>
                    </div>
                    {/* Show default saved address if present, otherwise legacy profile address */}
                    {(() => {
                      const defaultAddr = addresses.find(a => a.addressId === user?.defaultAddressId);
                      if (defaultAddr) {
                        return <p>{defaultAddr.recipientName} · {defaultAddr.flatNo}, {defaultAddr.building}, {defaultAddr.area}, {defaultAddr.city} — {defaultAddr.pincode}</p>;
                      }
                      return addressCard
                        ? <p>{addressCard}</p>
                        : <p>No saved delivery address yet.</p>;
                    })()}
                  </div>
                  <div className={styles.invoiceShortcut}>
                    <span className={styles.statIcon}><FileText size={18} /></span>
                    <div><p className={styles.eyebrow}>YOUR PAPER TRAIL</p><h3>Invoices, ready when you are.</h3></div>
                    <button type="button" className={styles.textButton} onClick={() => chooseTab("invoices")}>View invoices <ArrowRight size={15} /></button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "orders" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="YOUR PURCHASES" title="My orders" description="A record of the sets you’ve made your own." />
                {ordersLoading ? <LoadingMessage label="Loading your orders…" /> :
                  ordersError ? <ErrorMessage message={ordersError} onRetry={() => fetchOrders(orderPage)} /> :
                    orders.length ? (
                      <>
                        <div className={styles.orderList}>{orders.map(renderOrderCard)}</div>
                        {renderPager(orderPage, orderTotalPages, fetchOrders)}
                      </>
                    ) : <EmptyPanel icon={Package} title="No orders yet" message="Your first bedding set is only a few clicks away." action={<Link href="/shop" className={styles.primaryButton}>Explore collections <ArrowRight size={16} /></Link>} />}
              </div>
            )}

            {activeTab === "legacy-rentals" && hasLegacyRentals && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="PREVIOUS CLOsetRUSH SERVICE" title="Legacy rentals" description="Your earlier rental history and any existing rental plan remain available here." />
                {user?.selectedPlan?.orderType === "RENT" && user?.selectedPlan?.planName && (
                  <>
                    <div className={styles.legacyNote}>
                      <ShieldCheck size={20} />
                      <div><strong>{user.selectedPlan.planName}</strong><p>Existing rental plan · {user.selectedPlan.subscriptionType || "monthly"} service</p></div>
                      <span>{user.selectedPlan.isPaused ? "Paused" : "Plan on record"}</span>
                    </div>
                    {rentalActionMessage && <Notice success message={rentalActionMessage} />}
                    {rentalActionError && <Notice message={rentalActionError} />}
                    <div className={styles.legacyActions}>
                      {user.selectedPlan.isPaused ? (
                        <button type="button" className={styles.secondaryButton} disabled={rentalActionLoading} onClick={() => updateLegacyRental("resume-plan", null, "Your rental service has resumed.")}>
                          {rentalActionLoading ? "Updating…" : "Resume rental service"}
                        </button>
                      ) : (
                        <button type="button" className={styles.secondaryButton} disabled={rentalActionLoading} onClick={() => setPauseEditorOpen((open) => !open)}>
                          Pause rental service
                        </button>
                      )}
                      <button type="button" className={styles.dangerButton} disabled={rentalActionLoading} onClick={cancelLegacyRental}>
                        {rentalActionLoading ? "Updating…" : "Cancel rental service"}
                      </button>
                    </div>
                    {pauseEditorOpen && !user.selectedPlan.isPaused && (
                      <form className={styles.formCard} onSubmit={(event) => { event.preventDefault(); updateLegacyRental("pause-plan", { duration: pauseDuration, action: pauseAction }, "Your rental service has been paused."); }}>
                        <label>Pause duration
                          <select value={pauseDuration} onChange={(event) => setPauseDuration(event.target.value)}>
                            <option value="1 week">1 week</option>
                            <option value="2 weeks">2 weeks</option>
                            <option value="1 month">1 month</option>
                            <option value="2 months">2 months</option>
                            <option value="3 months">3 months</option>
                          </select>
                        </label>
                        <label>Linen preference
                          <select value={pauseAction} onChange={(event) => setPauseAction(event.target.value)}>
                            <option value="hold">Keep sheets at home</option>
                            <option value="pickup">Request linen collection</option>
                          </select>
                        </label>
                        <div className={styles.formActions}>
                          <button className={styles.primaryButton} type="submit" disabled={rentalActionLoading}>{rentalActionLoading ? "Updating…" : "Confirm pause"}</button>
                          <button className={styles.textButton} type="button" onClick={() => setPauseEditorOpen(false)}>Keep service active</button>
                        </div>
                      </form>
                    )}
                  </>
                )}
                {rentalLoading ? <LoadingMessage label="Loading rental history…" /> :
                  rentalError ? <ErrorMessage message={rentalError} onRetry={() => fetchRentals(rentalPage)} /> :
                    rentalOrders.length ? (
                      <>
                        <div className={styles.orderList}>{rentalOrders.map((order) => (
                          <article className={styles.rentalCard} key={order._id}>
                            <div>
                              <p className={styles.orderMeta}>{order.bundleOrderId} · {formatDate(order.createdAt || order.startDate)}</p>
                              <h3>{order.bundleName}</h3>
                              <p>{order.duration || "Rental service"} · {order.status || "Status not recorded"}</p>
                              {getInvoiceNumber(order) && <a className={styles.textButton} href={`/api/user/quote/pdf?orderId=${encodeURIComponent(order._id)}`}><ArrowDownToLine size={14} /> Invoice</a>}
                            </div>
                            <span>{formatMoney(getPaidAmount(order))}</span>
                          </article>
                        ))}</div>
                        {renderPager(rentalPage, rentalTotalPages, setRentalPage)}
                      </>
                    ) : !user?.selectedPlan?.planName && <EmptyPanel icon={RotateCcw} title="No rental orders found" message="There is no rental order history linked to your account." />}
                <p className={styles.legacyFootnote}>Rental records are shown for history only. This account area does not change or cancel existing rental services.</p>
              </div>
            )}

            {activeTab === "addresses" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="YOUR DELIVERY ADDRESSES" title="Saved addresses" description="Manage your saved delivery addresses. Up to 10 addresses per account." />
                {addressesLoading
                  ? <LoadingMessage label="Loading addresses…" />
                  : <AddressBook user={user} onUpdate={(updated) => { setUser(updated); setAddresses(updated.savedAddresses || []); }} />
                }
              </div>
            )}

            {activeTab === "invoices" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="PURCHASE RECORDS" title="My invoices" description="Download the original invoice snapshot saved with each order." />
                {ordersLoading ? <LoadingMessage label="Loading invoices…" /> :
                  ordersError ? <ErrorMessage message={ordersError} onRetry={() => fetchOrders(orderPage)} /> :
                    orders.filter((order) => getInvoiceNumber(order)).length ? (
                      <>
                        <div className={styles.invoiceList}>
                          {orders.filter((order) => getInvoiceNumber(order)).map((order) => (
                            <article className={styles.invoiceCard} key={order._id}>
                              <div className={styles.invoiceIcon}><FileText size={19} /></div>
                              <div className={styles.invoiceInfo}>
                                <p className={styles.eyebrow}>{getInvoiceNumber(order)}</p>
                                <h3>{order.bundleOrderId}</h3>
                                <p>{formatDate(order.invoice?.issuedAt || order.createdAt)} · {formatMoney(getPaidAmount(order))} paid</p>
                              </div>
                              <a className={styles.secondaryButton} href={`/api/user/quote/pdf?orderId=${encodeURIComponent(order._id)}`}><ArrowDownToLine size={16} /> Download PDF</a>
                            </article>
                          ))}
                        </div>
                        {renderPager(orderPage, orderTotalPages, fetchOrders)}
                      </>
                    ) : stats.purchaseOrders === 0
                      ? <EmptyPanel icon={FileText} title="No invoices yet" message="Your purchase invoice will appear here after an order is confirmed." />
                      : <EmptyPanel icon={FileText} title="No invoice recorded on this page" message="Only invoices with an existing invoice number are available to download." action={<button type="button" className={styles.secondaryButton} onClick={() => chooseTab("orders")}>View orders</button>} />}
              </div>
            )}

 {activeTab === "returns" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="AFTER YOUR ORDER" title="Returns & refunds" description="Manage return requests, cancellations and track refunds." />
                <ReturnsTab />
              </div>
            )}

            {activeTab === "profile" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="ACCOUNT DETAILS" title="My profile" description="Your sign-in identity and contact details." />
                {profileMessage && <Notice success message={profileMessage} />}
                {profileError && <Notice message={profileError} />}
                <form className={styles.formCard} onSubmit={(event) => updateProfile(event, "Profile saved.")}>
                  <div className={styles.formGrid}>
                    <label>Full name<input required value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} /></label>
                    <label>Email address<input required type="email" value={profileForm.email} onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })} /></label>
                    <label>Mobile number<input required inputMode="numeric" maxLength={10} value={profileForm.mobile} onChange={(event) => setProfileForm({ ...profileForm, mobile: event.target.value.replace(/\D/g, "") })} /></label>
                    <label>Account type<input value={user?.accountType || "Individual User"} readOnly /></label>
                  </div>
                  <div className={styles.formActions}><button className={styles.primaryButton} type="submit" disabled={profileSaving}>{profileSaving ? "Saving…" : "Save profile"} <Check size={16} /></button></div>
                </form>
                <div className={styles.securityNote}><ShieldCheck size={19} /><p>Your account sign-in and verification methods are unchanged. Passwords and authentication tokens are never shown here.</p></div>
                <div className={styles.deleteAccount}>
                  <div><h3>Delete account</h3><p>Account deletion remains subject to existing active-service and order checks.</p></div>
                  <button className={styles.dangerButton} type="button" onClick={deleteAccount} disabled={profileDeleting}>{profileDeleting ? "Deleting…" : "Delete account"}</button>
                </div>
                <button className={styles.signOutLink} type="button" onClick={signOut}><LogOut size={16} /> Sign out</button>
              </div>
            )}

            {activeTab === "support" && (
              <div className={styles.sectionStack}>
                <SectionHeading eyebrow="HERE TO HELP" title="Help & support" description="Ask about an order, payment, delivery, or anything else." />
                {ticketMessage && <Notice success message={ticketMessage} />}
                {ticketsError && <Notice message={ticketsError} />}
                <form className={styles.formCard} onSubmit={createTicket}>
                  <label>How can we help?<textarea rows="4" maxLength={2000} required value={ticketSubject} onChange={(event) => setTicketSubject(event.target.value)} placeholder="Tell us about your order, payment or delivery question." /></label>
                  <div className={styles.supportFormBottom}>
                    <label>Priority<select value={ticketPriority} onChange={(event) => setTicketPriority(event.target.value)}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="CRITICAL">Critical</option></select></label>
                    <button type="submit" className={styles.primaryButton} disabled={ticketSubmitting}>{ticketSubmitting ? "Sending…" : "Create support request"} <ArrowRight size={16} /></button>
                  </div>
                </form>
                <div className={styles.blockHeading}><div><p className={styles.eyebrow}>YOUR HISTORY</p><h3>Previous requests</h3></div></div>
                {ticketsLoading ? <LoadingMessage label="Loading support history…" /> :
                  tickets.length ? <div className={styles.ticketList}>{tickets.map((ticket) => (
                    <article className={styles.ticketCard} key={ticket._id}>
                      <div><p className={styles.orderMeta}>{ticket.ticketId} · {formatDate(ticket.createdAt)}</p><h3>{ticket.subject}</h3></div>
                      <span className={`${styles.ticketStatus} ${ticket.status === "CLOSED" ? styles.closed : ""}`}>{String(ticket.status || "OPEN").replace("_", " ")}</span>
                    </article>
                  ))}</div> : !ticketsLoading && !ticketsError && <EmptyPanel icon={CircleHelp} title="No support requests yet" message="Any request you create will appear here with its latest status." />}
              </div>
            )}
          </section>
        </div>

        <ShopAgain />
      </main>
      <Footer showWaitlist={false} />

      {selectedOrder && <OrderDetails order={selectedOrder} onClose={() => setSelectedOrder(null)} onSupport={requestOrderHelp} />}
    </>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className={styles.statCard}>
      <span className={styles.statIcon}><Icon size={18} strokeWidth={1.7} /></span>
      <span className={styles.statLabel}>{label}</span>
      <strong className={styles.statValue}>{value}</strong>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return <div className={styles.sectionIntro}><p className={styles.eyebrow}>{eyebrow}</p><h2>{title}</h2><p>{description}</p></div>;
}

function LoadingMessage({ label }) {
  return <div className={styles.stateMessage} role="status"><LoaderCircle className={styles.spinner} size={20} />{label}</div>;
}

function ErrorMessage({ message, onRetry }) {
  return <div className={styles.errorPanel} role="alert"><AlertCircle size={18} /><span>{message}</span><button type="button" className={styles.textButton} onClick={onRetry}>Try again</button></div>;
}

function EmptyPanel({ icon: Icon, title, message, action }) {
  return <div className={styles.emptyPanel}><Icon size={25} strokeWidth={1.5} /><h3>{title}</h3><p>{message}</p>{action}</div>;
}

function Notice({ message, success = false }) {
  const Icon = success ? CheckCircle2 : AlertCircle;
  return <div className={`${styles.notice} ${success ? styles.successNotice : ""}`} role={success ? "status" : "alert"}><Icon size={17} />{message}</div>;
}

function OrderTimeline({ order }) {
  const fulfillment = getFulfillment(order);
  const terminal = ["cancelled", "returned", "refunded"].includes(fulfillment.state);
  const completed = {
    confirmed: fulfillment.state !== "unknown" && !terminal,
    packed: ["packed", "shipped", "delivered"].includes(fulfillment.state),
    shipped: ["shipped", "delivered"].includes(fulfillment.state),
    delivered: fulfillment.state === "delivered",
  };
  const steps = [
    ["confirmed", "Order confirmed"],
    ["packed", "Packed"],
    ["shipped", "Shipped"],
    ["delivered", "Delivered"],
  ];
  return (
    <div className={styles.timeline}>
      {terminal && <p className={styles.terminalNotice}>This order is {fulfillment.label.toLowerCase()}.</p>}
      {steps.map(([key, label], index) => (
        <div className={`${styles.timelineStep} ${completed[key] ? styles.stepComplete : ""}`} key={key}>
          <span className={styles.timelineDot}>{completed[key] ? <Check size={13} /> : `0${index + 1}`}</span>
          <span>{label}</span>
        </div>
      ))}
      {fulfillment.state === "confirmed" && <p className={styles.timelineFootnote}>Further shipment updates will appear when recorded.</p>}
    </div>
  );
}

function OrderDetails({ order, onClose, onSupport }) {
  const items = getLineItems(order);
  const fulfillment = getFulfillment(order);
  const invoiceNumber = getInvoiceNumber(order);
  const subtotal = order.subtotalRupees ?? order.invoice?.subtotal;
  const discount = order.discount ?? order.invoice?.discount ?? 0;
  const shipping = order.shippingRupees;
  // GST breakdown — use new fields if available, fall back to legacy gst field
  const gstRupees    = order.gstRupees     ?? order.gst ?? order.invoice?.gst ?? 0;
  const cgstRupees   = order.cgstRupees    ?? 0;
  const sgstRupees   = order.sgstRupees    ?? 0;
  const igstRupees   = order.igstRupees    ?? 0;
  const taxType      = order.taxType       ?? null;
  const taxableAmt   = order.taxableAmountRupees ?? order.invoice?.taxableAmount ?? null;
  const hasGst       = Number(gstRupees) > 0;
  const isCgstSgst   = taxType === "CGST_SGST";
  return (
    <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={styles.orderDialog} role="dialog" aria-modal="true" aria-labelledby="order-dialog-title">
        <div className={styles.dialogHeader}>
          <div><p className={styles.eyebrow}>ORDER DETAILS</p><h2 id="order-dialog-title">{order.bundleOrderId}</h2><p>{formatDate(order.createdAt || order.startDate)}</p></div>
          <button className={styles.iconButton} type="button" onClick={onClose} aria-label="Close order details"><X size={19} /></button>
        </div>
        <div className={styles.dialogBody}>
          <div className={styles.orderPills}><span className={`${styles.statusPill} ${styles[fulfillment.state]}`}>{fulfillment.label}</span><span className={styles.paymentPill}>Payment · {getPaymentLabel(order)}</span></div>
          <OrderTimeline order={order} />
          <div className={styles.detailSection}>
            <h3>Items in this order</h3>
            {items.map((item, index) => (
              <div className={styles.detailItem} key={`${item.productId || item.productName}-${index}`}>
                <div><strong>{item.productName || order.bundleName}</strong><p>{collectionName(item.collection)}{item.sizeId ? ` · ${String(item.sizeId).toUpperCase()} bed` : " · Size not recorded"} · Qty {item.qty || 1}</p></div>
                <div><strong>{item.unitPriceRupees !== null && item.unitPriceRupees !== undefined ? formatMoney(item.unitPriceRupees) : "—"}</strong><small>each</small></div>
              </div>
            ))}
          </div>
          <div className={styles.detailSection}>
            <h3>Payment summary</h3>
            <SummaryRow label="Subtotal" value={subtotal !== null && subtotal !== undefined ? formatMoney(subtotal) : "Not recorded"} />
            {Number(discount) > 0 && <SummaryRow label="Discount" value={`−${formatMoney(discount)}`} />}
            {taxableAmt !== null && taxableAmt !== undefined && <SummaryRow label="Taxable amount" value={formatMoney(taxableAmt)} />}
            {hasGst && isCgstSgst && Number(cgstRupees) > 0 && (
              <>
                <SummaryRow label="CGST (2.5%)" value={formatMoney(cgstRupees)} />
                <SummaryRow label="SGST (2.5%)" value={formatMoney(sgstRupees)} />
              </>
            )}
            {hasGst && !isCgstSgst && <SummaryRow label="IGST (5%)" value={formatMoney(igstRupees || gstRupees)} />}
            {!hasGst && Number(order.gst ?? 0) > 0 && <SummaryRow label="Tax" value={formatMoney(order.gst)} />}
            {shipping !== null && shipping !== undefined && <SummaryRow label="Shipping" value={Number(shipping) === 0 ? "Free" : formatMoney(shipping)} />}
            <SummaryRow label="Total paid" value={formatMoney(getPaidAmount(order))} emphasized />
            {order.supplierGSTIN && (
              <p style={{ fontSize: "0.75rem", color: "var(--s-muted)", marginTop: "0.375rem" }}>
                GSTIN: {order.supplierGSTIN} · HSN: {order.hsnCode || "6302"}
              </p>
            )}
          </div>
          <div className={styles.detailSection}>
            <h3>Delivery address</h3>
            <p className={styles.deliveryAddress}>{order.deliveryAddress || "No delivery address was recorded on this order."}</p>
          </div>
        </div>
        <div className={styles.dialogActions}>
          {invoiceNumber && <a className={styles.secondaryButton} href={`/api/user/quote/pdf?orderId=${encodeURIComponent(order._id)}`}><ArrowDownToLine size={16} /> Download invoice</a>}
          <button type="button" className={styles.primaryButton} onClick={() => onSupport(order)}><Phone size={15} /> Get order support</button>
        </div>
      </section>
    </div>
  );
}

function SummaryRow({ label, value, emphasized = false }) {
  return <div className={`${styles.summaryRow} ${emphasized ? styles.totalRow : ""}`}><span>{label}</span><strong>{value}</strong></div>;
}

function ShopAgain() {
  return (
    <section className={styles.shopAgain}>
      <p className={styles.eyebrow}>MAKE ROOM FOR A RESET</p>
      <h2>it&apos;s not my problem anymore</h2>
      <p>Good sheets. Better mornings. Pick your kind of calm.</p>
      <div className={styles.collectionLinks}><span>The Anime Edit</span><i aria-hidden="true" /><span>The Classic Edit</span></div>
      <Link href="/shop" className={styles.shopLink}>Explore collections <ArrowRight size={16} /></Link>
    </section>
  );
}
