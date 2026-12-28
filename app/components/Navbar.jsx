"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import InstallPWA from "./InstallPWA";
import { usePathname } from "next/navigation";
import NavBagButton from "./shop/NavBagButton";
import { useShopping, OV } from "./shop/ShoppingProvider";
import s from "./Navbar.module.css";

export default function Navbar({ forceSolid = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const lastScrollY = useRef(0);

  const pathname = usePathname();
  const isHome = pathname === "/";

  const { overlay } = useShopping();
  const overlayOpen = Boolean(overlay && overlay !== OV.NONE);

  // Auth session
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch("/api/auth/me");

        if (res.ok) {
          const data = await res.json();

          if (data.authenticated) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error("Session check error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, []);

  // Logout
  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (res.ok) {
        setUser(null);
        window.location.reload();
      }
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  // Smart sticky navbar
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;

      setScrolled(y > 24);

      if (isOpen || overlayOpen || focusWithin || y < 88) {
        setVisible(true);
        lastScrollY.current = y;
        return;
      }

      if (y < lastScrollY.current - 4) {
        setVisible(true);
      } else if (y > lastScrollY.current + 8) {
        setVisible(false);
      }

      lastScrollY.current = y;
    };

    onScroll();

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, [isOpen, overlayOpen, focusWithin]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Close mobile menu on Escape
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  // Prevent body scrolling while mobile menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else if (!overlayOpen) {
      document.body.style.overflow = "";
    }

    return () => {
      if (!overlayOpen) {
        document.body.style.overflow = "";
      }
    };
  }, [isOpen, overlayOpen]);

  // Navigation items
  const navItems = [
    { name: "Home", href: "/", num: "01" },
    { name: "Shop", href: "/shop", num: "02" },
    { name: "About", href: "/about", num: "03" },
    { name: "Blog", href: "/blog", num: "04" },
  ];

  const isActive = (href) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(href + "/");

  const showNav =
    visible || isOpen || overlayOpen || focusWithin;

  return (
    <>
      <nav
        className={`${s.nav} ${
          !showNav ? s.navHidden : ""
        } ${
          scrolled || forceSolid ? s.navScrolled : ""
        }`}
        aria-label="Main navigation"
        onFocusCapture={() => {
          setFocusWithin(true);
          setVisible(true);
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setFocusWithin(false);
          }
        }}
      >
        <div className={s.bar}>

          {/* Brand Logo */}
          <Link
            href="/"
            aria-label="ClosetRush home"
            className={s.brand}
          >
            <span className={s.logoMark}>
              <img
                src="/logo.png"
                alt="ClosetRush"
                className={s.logoImg}
              />
            </span>

            <span className={s.brandWord}>
              ClosetRush
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className={s.navLinks}>
            {navItems.map((item) => {
              const active = isActive(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`${s.navLink} ${
                    active ? s.navLinkActive : ""
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  {active && (
                    <span
                      className={s.activeDot}
                      aria-hidden="true"
                    />
                  )}

                  {item.name}
                </Link>
              );
            })}
          </div>

          {/* Desktop Actions */}
          <div className={s.navActions}>
            {loading ? (
              <>
                <NavBagButton
                  size={18}
                  className={s.bagBtn}
                />

                <span
                  role="status"
                  aria-label="Checking session"
                  style={{
                    display: "block",
                    width: "180px",
                    height: "36px",
                    borderRadius: "999px",
                    background: "rgba(250,249,246,0.08)",
                  }}
                />
              </>
            ) : user ? (
              <>
                {/* Logged-in User */}
                <span className={s.greeting}>
                  Hi, {user.name.split(" ")[0]}
                </span>

                {/* Admin Panel */}
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    className={s.roleLink}
                  >
                    Admin
                  </Link>
                )}

                {/* Install App */}
                <InstallPWA />

                {/* Role-based Dashboard */}
                {user.role === "warehouse" ? (
                  <Link
                    href="/warehouse"
                    className={s.roleLink}
                  >
                    Warehouse
                  </Link>
                ) : user.role === "logistics" ? (
                  <Link
                    href="/logistics"
                    className={s.roleLink}
                  >
                    Logistics
                  </Link>
                ) : (
                  <Link
                    href="/dashboard"
                    className={s.dashboardBtn}
                    title="Dashboard"
                    aria-label="Dashboard"
                  >
                    <LayoutDashboard
                      size={18}
                      strokeWidth={1.75}
                    />
                  </Link>
                )}

                {/* Shopping Bag */}
                <NavBagButton
                  size={18}
                  className={s.bagBtn}
                />

                {/* Logout */}
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Logout"
                  aria-label="Logout"
                  className={s.logoutBtn}
                >
                  <LogOut
                    size={14}
                    strokeWidth={1.75}
                  />
                </button>
              </>
            ) : (
              <>
                {/* Logged-out Shopping Bag */}
                <NavBagButton
                  size={17}
                  className={s.bagBtn}
                />

                {/* Login */}
                <Link
                  href="/login"
                  className={s.accountLink}
                >
                  Login
                </Link>

                <span
                  className={s.divider}
                  aria-hidden="true"
                />

                {/* Install App */}
                <InstallPWA />
              </>
            )}
          </div>

          {/* Mobile Right Controls */}
          <div className={s.mobileActions}>
            <NavBagButton
              size={18}
              className={s.bagBtn}
            />

            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              aria-controls="mobile-menu"
              aria-expanded={isOpen}
              aria-label={
                isOpen
                  ? "Close menu"
                  : "Open main menu"
              }
              className={`${s.menuToggle} ${
                isOpen ? s.menuOpen : ""
              }`}
            >
              <span>
                {isOpen ? "Close" : "Menu"}
              </span>

              <span
                className={s.menuLines}
                aria-hidden="true"
              >
                <span
                  className={`${s.menuLine} ${s.menuLineTop}`}
                />

                <span
                  className={`${s.menuLine} ${s.menuLineBottom}`}
                />
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        className={`${s.drawer} ${
          isOpen ? s.drawerOpen : ""
        }`}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div>
          <p className={s.drawerMeta}>
            ClosetRush — Directory
          </p>

          <div className={s.drawerList}>
            {navItems.map((item) => {
              const active = isActive(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`${s.drawerItem} ${
                    active ? s.drawerItemActive : ""
                  }`}
                >
                  <span className={s.drawerItemLeft}>
                    <span className={s.drawerNum}>
                      {item.num}
                    </span>

                    <span className={s.drawerLabel}>
                      {item.name}
                    </span>
                  </span>

                  {active && (
                    <span className={s.drawerActiveBadge}>
                      Current
                    </span>
                  )}

                  <ArrowUpRight
                    size={18}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Mobile Drawer Footer */}
        <div className={s.drawerFooter}>
          <p className={s.drawerSubMeta}>
            The Anime Edit / The Classic Edit
          </p>

          <p className={s.drawerTagline}>
            It&apos;s not my problem anymore.
          </p>

          <div className={s.drawerActions}>
            {loading ? (
              <span
                role="status"
                aria-label="Checking session"
                style={{
                  display: "block",
                  width: "100%",
                  height: "48px",
                  borderRadius: "12px",
                  background: "rgba(250,249,246,0.08)",
                }}
              />
            ) : user ? (
              <>
                <span className={s.drawerUserLabel}>
                  Signed in as {user.name}
                </span>

                {user.role === "warehouse" ? (
                  <Link
                    href="/warehouse"
                    onClick={() => setIsOpen(false)}
                    className={s.drawerBtnPrimary}
                  >
                    Warehouse
                  </Link>
                ) : user.role === "logistics" ? (
                  <Link
                    href="/logistics"
                    onClick={() => setIsOpen(false)}
                    className={s.drawerBtnPrimary}
                  >
                    Logistics
                  </Link>
                ) : (
                  <Link
                    href="/dashboard"
                    onClick={() => setIsOpen(false)}
                    className={s.drawerBtnPrimary}
                  >
                    My Account
                  </Link>
                )}

                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setIsOpen(false)}
                    className={s.drawerBtnSecondary}
                  >
                    Admin Panel
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    handleLogout();
                  }}
                  className={s.drawerBtnSecondary}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                {/* Mobile Shop Now Button */}
                <Link
                  href="/shop"
                  onClick={() => setIsOpen(false)}
                  className={s.drawerBtnPrimary}
                >
                  <span>Shop Now</span>

                  <ArrowRight
                    size={14}
                    strokeWidth={2}
                  />
                </Link>

                {/* Mobile Login */}
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className={s.drawerBtnSecondary}
                >
                  Log In
                </Link>
              </>
            )}

            <div className={s.drawerPwa}>
              <InstallPWA />
            </div>
          </div>
        </div>
      </div>

      {/* Inner page spacing */}
      {!isHome && (
        <div
          className={s.spacer}
          aria-hidden="true"
        />
      )}
    </>
  );
}

// Backward compatibility
export function dashLinkStyle() {
  return {
    fontFamily:
      '"General Sans", var(--font-sans), system-ui, sans-serif',
    fontSize: "13px",
    fontWeight: 600,
    display: "inline-flex",
    alignItems: "center",
    padding: "0.4rem 1rem",
    borderRadius: "4px",
    textDecoration: "none",
    whiteSpace: "nowrap",
    background: "rgba(3,32,38,0.06)",
    color: "#032026",
    border: "1px solid rgba(3,32,38,0.18)",
    transition: "background 220ms ease",
  };
}