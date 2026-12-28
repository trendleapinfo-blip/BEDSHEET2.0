"use client";

/**
 * ClosetRush Homepage — V6
 *
 * Structure:
 *   1. Navbar
 *   2. Hero (Creative Editorial Collage)
 *   3. Brand Strip (Oxblood marquee)
 *   4. Product Collection (unified tabs: All / Anime / Classic)
 *   5. Fabric Info (compact quality section)
 *   6. Footer
 *
 * Removed: oversized wordmark, separate Anime/Classic editorial chapters,
 *          Brand Manifesto, Closing/Signature section.
 */

import React from "react";
import Navbar         from "./components/Navbar";
import Footer         from "./components/Footer";
import AnimePopup     from "./components/AnimePopup";
import HeroSection    from "./components/homepage/HeroSection";
import BrandStrip     from "./components/homepage/BrandStrip";
import ProductCollection from "./components/homepage/ProductCollection";
import FabricInfo     from "./components/homepage/FabricInfo";
import s from "./homepage.module.css";

export default function Home() {
  return (
    <div className={s.hp} id="home">
      <Navbar />

      <main>
        {/* Homepage popup — anime edition campaign */}
        <AnimePopup />

        {/* 01 — Editorial Collage Hero */}
        <HeroSection />

        {/* Oxblood brand strip marquee */}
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
