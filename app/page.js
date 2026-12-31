"use client";

/**
 * ClosetRush Homepage — V6
 *
 * Structure:
 *   1. Navbar
 *   2. Hero (Creative Editorial Collage)
 *   3. Brand Strip (marquee)
 *   4. Product Collection (unified tabs: All / Anime)
 *   5. Fabric Info (compact quality section)
 *   6. Footer
 */

import React from "react";
import Script from "next/script";
import Navbar         from "./components/Navbar";
import Footer         from "./components/Footer";
import AnimePopup     from "./components/AnimePopup";
import HeroSection    from "./components/homepage/HeroSection";
import BrandStrip     from "./components/homepage/BrandStrip";
import ProductCollection from "./components/homepage/ProductCollection";
import FabricInfo     from "./components/homepage/FabricInfo";
import s from "./homepage.module.css";

/* Structured data — reflects current D2C bedding business */
const structuredData = {
  "@context": "https://schema.org",
  "@type": "Store",
  "name": "ClosetRush",
  "description": "Anime-inspired bedsheets and distinctive bedding designs. Shop single bedsheet sets with matching pillow covers.",
  "url": "https://www.closetrush.in",
  "logo": "https://www.closetrush.in/logo.png",
  "currenciesAccepted": "INR",
  "priceRange": "₹₹",
  "areaServed": "India",
};

export default function Home() {
  return (
    <div className={s.hp} id="home">
      <Script
        id="homepage-structured-data"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        strategy="afterInteractive"
      />

      <Navbar />

      <main>
        {/* Homepage popup — anime edition campaign */}
        <AnimePopup />

        {/* 01 — Editorial Collage Hero */}
        <HeroSection />

        {/* Marquee brand strip */}
        <BrandStrip />

        {/* 02 — Unified shoppable product grid */}
        <ProductCollection />

        {/* 03 — Compact fabric/quality section */}
        <FabricInfo />
      </main>

      <Footer />
    </div>
  );
}
