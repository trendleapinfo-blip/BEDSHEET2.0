"use client";

import React from "react";
import Link from "next/link";

/* ─── Social Icon SVGs ─────────────────────────────────────────── */
export const LinkedInIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

export const InstagramIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export const YoutubeIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

export const FacebookIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

export const WhatsAppIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

export const mandatorySocialLinks = [
  {
    name: "LinkedIn",
    label: "LinkedIn",
    handle: "ClosetRush",
    href: "https://www.linkedin.com/company/closet-rush/",
    icon: LinkedInIcon,
  },
  {
    name: "Instagram",
    label: "Instagram",
    handle: "@closetrush_official",
    href: "https://www.instagram.com/closetrush_official?igsh=bTN1ZHhhN2Fvdzdv",
    icon: InstagramIcon,
  },
  {
    name: "YouTube",
    label: "YouTube",
    handle: "@Closetrush_official",
    href: "https://www.youtube.com/@Closetrush_official",
    icon: YoutubeIcon,
  },
  {
    name: "Facebook",
    label: "Facebook",
    handle: "ClosetRush",
    href: "https://www.facebook.com/share/1HHX3sAgZG/",
    icon: FacebookIcon,
  },
  {
    name: "WhatsApp",
    label: "WhatsApp",
    handle: "+91 75248 88707",
    href: "https://wa.me/+917524888707",
    icon: WhatsAppIcon,
  },
];

/* ─── Footer ───────────────────────────────────────────────────── */
export default function Footer() {
  return (
    <footer
      id="footer"
      style={{
        backgroundColor: "#032026",
        color: "#FAF9F6",
        position: "relative",
        zIndex: 20,
      }}
    >

      {/* ── Main content ── */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 1280,
          margin: "0 auto",
          padding: "72px 32px 0",
        }}
      >
        {/* Top section: brand statement + nav columns */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "48px 40px",
            paddingBottom: 56,
            borderBottom: "1px solid rgba(250,249,246,0.12)",
          }}
        >
          {/* Brand column */}
          <div style={{ gridColumn: "span 1" }}>
            <p
              style={{
                fontFamily: "'Clash Display', sans-serif",
                fontWeight: 700,
                fontSize: "clamp(1.5rem, 3vw, 2.25rem)",
                letterSpacing: "-0.02em",
                lineHeight: 1.1,
                color: "#FAF9F6",
                marginBottom: 16,
              }}
            >
              Premium bedding,<br />
              <span style={{ color: "#05D4B5" }}>no compromise.</span>
            </p>
            <p
              style={{
                fontSize: 13,
                lineHeight: 1.65,
                color: "rgba(250,249,246,0.6)",
                maxWidth: 280,
                marginBottom: 24,
                fontFamily: "'General Sans', sans-serif",
              }}
            >
              Organic luxury linens, ethically made and delivered direct to your door.
              India&apos;s first bedding brand built for the generation that cares about
              quality and conscience equally.
            </p>
            {/* Social icons row */}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {mandatorySocialLinks.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.name}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.name}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      border: "1px solid rgba(250,249,246,0.2)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "rgba(250,249,246,0.7)",
                      transition: "background 0.2s, border-color 0.2s, color 0.2s",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "rgba(5,212,181,0.15)";
                      e.currentTarget.style.borderColor = "#05D4B5";
                      e.currentTarget.style.color = "#05D4B5";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.borderColor = "rgba(250,249,246,0.2)";
                      e.currentTarget.style.color = "rgba(250,249,246,0.7)";
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Explore */}
          <div>
            <p
              style={{
                fontFamily: "'General Sans', sans-serif",
                fontWeight: 600,
                fontSize: 10,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#05D4B5",
                marginBottom: 20,
              }}
            >
              Explore
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                { label: "Home", href: "/" },
                { label: "Shop Bedding", href: "/shop" },
                { label: "Blog & Sleep Guides", href: "/blog" },
                { label: "About Us", href: "/about" },
                { label: "Service Locations", href: "/location" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    style={{
                      fontFamily: "'General Sans', sans-serif",
                      fontSize: 13,
                      color: "rgba(250,249,246,0.65)",
                      textDecoration: "none",
                      transition: "color 0.2s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#FAF9F6")}
                    onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(250,249,246,0.65)")}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies */}
          <div>
            <p
              style={{
                fontFamily: "'General Sans', sans-serif",
                fontWeight: 600,
                fontSize: 10,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#05D4B5",
                marginBottom: 20,
              }}
            >
              Policies
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                { label: "Terms & Conditions", href: "/terms" },
                { label: "Privacy Policy", href: "/privacy" },
                { label: "Shipping & Delivery", href: "/shipping" },
                { label: "Cancellations & Refunds", href: "/cancellation" },
                { label: "Member Sign In", href: "/login" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    style={{
                      fontFamily: "'General Sans', sans-serif",
                      fontSize: 13,
                      color: "rgba(250,249,246,0.65)",
                      textDecoration: "none",
                      transition: "color 0.2s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#FAF9F6")}
                    onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(250,249,246,0.65)")}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <p
              style={{
                fontFamily: "'General Sans', sans-serif",
                fontWeight: 600,
                fontSize: 10,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#05D4B5",
                marginBottom: 20,
              }}
            >
              Connect
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              {mandatorySocialLinks.map((s) => {
                const Icon = s.icon;
                return (
                  <li key={s.name}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        textDecoration: "none",
                        color: "rgba(250,249,246,0.65)",
                        fontFamily: "'General Sans', sans-serif",
                        fontSize: 13,
                        transition: "color 0.2s",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = "#05D4B5")}
                      onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(250,249,246,0.65)")}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{s.handle}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* ── Bottom bar ── */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "24px 0 32px",
          }}
        >
          <p
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: 11,
              color: "rgba(250,249,246,0.35)",
              margin: 0,
            }}
          >
            © {new Date().getFullYear()} ClosetRush. All rights reserved.
          </p>
          <p
            style={{
              fontFamily: "'General Sans', sans-serif",
              fontSize: 11,
              color: "rgba(250,249,246,0.35)",
              margin: 0,
            }}
          >
            Made with intention · Gurugram & Noida
          </p>
        </div>
      </div>

    </footer>
  );
}
