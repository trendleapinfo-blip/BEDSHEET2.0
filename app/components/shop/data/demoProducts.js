/**
 * ClosetRush — Storefront Product Catalogue
 *
 * PHASE 3 / PHASE 4 — Single Product Launch Mode
 *
 * Only prod-anime-001 (Luffy) is active for the current launch.
 * Other designs are defined but marked inactive / coming soon.
 *
 * Pricing displayed here is sourced from the live API (/api/public/products).
 * This file contains FALLBACK values only for use before the API responds.
 * See: ShoppingProvider.jsx → product fetching.
 *
 * Image files are in /public/products/ — PNG format, exact filenames.
 * DO NOT rename image files.
 */

import { PRODUCT_CATALOG_PRICING } from "@/lib/productCatalogPricing";

/** Actual product image paths — verified on disk */
export const PRODUCT_IMAGES = {
  luffy:    "/products/luffy.png",
  gojo:     "/products/gojo.png",
  "luffy-2": "/products/luffy-2.png",
  luiffy3:  "/products/luiffy3.png",  // exact filename preserved
};

/** Shop banner — using active product image */
export const SHOP_ASSETS = {
  banner:  "/products/luffy.png",
  anime1:  "/products/luffy.png",
  anime2:  "/products/gojo.png",
};

/** Sizes available */
export const BED_SIZES = [
  { id: "single", label: "Single", dims: "60 × 90 in" },
  { id: "double", label: "Double", dims: "78 × 90 in" },
  { id: "queen",  label: "Queen",  dims: "84 × 90 in" },
  { id: "king",   label: "King",   dims: "90 × 90 in" },
];

/**
 * STOREFRONT_PRODUCTS — products visible in the storefront.
 *
 * Rules for current launch:
 *   - Only prod-anime-001 has available: true
 *   - Only "single" size is active for the launch product
 *   - Other products are isComingSoon: true so they cannot be purchased
 *   - Demo/classic products are hidden from the storefront (available: false, hideFromStorefront: true)
 *
 * Pricing uses PRODUCT_CATALOG_PRICING as fallback.
 * Live pricing is fetched from /api/public/products by ShoppingProvider.
 */
export const DEMO_PRODUCTS = [
  // ── ACTIVE LAUNCH PRODUCT ──────────────────────────────────────────────
  {
    id:              "prod-anime-001",
    name:            "Luffy Anime Bedsheet Set",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-001"],
    images:          [PRODUCT_IMAGES.luffy],
    description:     "A bold Luffy anime printed single bedsheet with one matching pillow cover.",
    shortDescription: "Luffy anime printed single bedsheet set.",
    includes:        ["1 Bedsheet", "1 Pillow Cover"],
    care:            "Machine wash cold. Tumble dry low. Do not bleach. Wash inside out.",
    fabricDetails:   "",
    // Only Single is available for launch
    sizes:           ["single"],
    available:       true,
    isNew:           true,
    isComingSoon:    false,
    isFeatured:      true,
    hideFromStorefront: false,
    tags:            ["anime", "luffy", "printed"],
  },

  // ── INACTIVE — Coming Soon ─────────────────────────────────────────────
  {
    id:              "prod-anime-gojo",
    name:            "Gojo Anime Bedsheet Set",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-gojo"],
    images:          [PRODUCT_IMAGES.gojo],
    description:     "Gojo Anime Bedsheet Set. Coming soon.",
    shortDescription: "Coming soon.",
    includes:        [],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single"],
    available:       false,
    isNew:           false,
    isComingSoon:    true,
    isFeatured:      false,
    hideFromStorefront: false,
    tags:            ["anime", "gojo", "printed"],
  },
  {
    id:              "prod-anime-luffy-2",
    name:            "Luffy Anime Bedsheet Set - Design 2",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-luffy-2"],
    images:          [PRODUCT_IMAGES["luffy-2"]],
    description:     "Luffy Anime Bedsheet Set - Design 2. Coming soon.",
    shortDescription: "Coming soon.",
    includes:        [],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single"],
    available:       false,
    isNew:           false,
    isComingSoon:    true,
    isFeatured:      false,
    hideFromStorefront: false,
    tags:            ["anime", "luffy", "printed"],
  },
  {
    id:              "prod-anime-luffy-3",
    name:            "Luffy Anime Bedsheet Set - Design 3",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-luffy-3"],
    images:          [PRODUCT_IMAGES.luiffy3],
    description:     "Luffy Anime Bedsheet Set - Design 3. Coming soon.",
    shortDescription: "Coming soon.",
    includes:        [],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single"],
    available:       false,
    isNew:           false,
    isComingSoon:    true,
    isFeatured:      false,
    hideFromStorefront: false,
    tags:            ["anime", "luffy", "printed"],
  },

  // ── LEGACY — hidden from storefront (classic products, unrelated to current launch) ──
  {
    id:              "prod-anime-002",
    name:            "Anime Character Print Set",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    ...PRODUCT_CATALOG_PRICING["prod-anime-002"],
    images:          [PRODUCT_IMAGES.gojo],
    description:     "Main character energy in every fold. Bold character-inspired prints on premium cotton.",
    includes:        ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single", "double", "queen", "king"],
    available:       false,
    isNew:           false,
    isComingSoon:    true,
    isFeatured:      false,
    hideFromStorefront: true,  // hidden from public storefront
    tags:            ["anime", "printed"],
  },
  {
    id:              "prod-classic-001",
    name:            "Classic Minimal Bedsheet Set",
    collection:      "classic",
    collectionLabel: "The Classic Edit",
    ...PRODUCT_CATALOG_PRICING["prod-classic-001"],
    images:          ["/cat_single.png"],
    description:     "Clean lines. Calm mornings.",
    includes:        ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single", "double", "queen", "king"],
    available:       false,
    isNew:           false,
    isComingSoon:    false,
    isFeatured:      false,
    hideFromStorefront: true,  // hidden from public storefront
    tags:            ["classic", "minimal"],
  },
  {
    id:              "prod-classic-002",
    name:            "Botanical Print Bedsheet Set",
    collection:      "classic",
    collectionLabel: "The Classic Edit",
    ...PRODUCT_CATALOG_PRICING["prod-classic-002"],
    images:          ["/cat_single.png"],
    description:     "Soft botanical patterns that bring calm to any bedroom.",
    includes:        ["1 Fitted Bedsheet", "2 Pillow Covers"],
    care:            "Machine wash cold. Tumble dry low. Do not bleach.",
    sizes:           ["single", "double", "queen", "king"],
    available:       false,
    isNew:           false,
    isComingSoon:    false,
    isFeatured:      false,
    hideFromStorefront: true,  // hidden from public storefront
    tags:            ["classic", "botanical"],
  },
];

/**
 * STOREFRONT_PRODUCTS — only products that should appear in the public shop.
 * Filters out hideFromStorefront products.
 */
export const STOREFRONT_PRODUCTS = DEMO_PRODUCTS.filter(
  (p) => !p.hideFromStorefront
);

/**
 * ACTIVE_PRODUCT — the single product configured for the current launch.
 */
export const ACTIVE_PRODUCT = DEMO_PRODUCTS.find(
  (p) => p.id === "prod-anime-001"
);

/** Demo coupons removed — use real coupons from admin dashboard. */
export const DEMO_COUPONS = {};
