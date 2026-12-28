/**
 * ClosetRush Homepage — Centralized Asset Configuration V5
 *
 * All homepage image paths in one place.
 * Updated to use actual product photographs from /public/products/.
 *
 * Product images discovered on disk:
 *   /public/products/luffy.png    — Luffy Anime Bedsheet Set (ACTIVE)
 *   /public/products/gojo.png     — Gojo Anime Bedsheet Set (inactive)
 *   /public/products/luffy-2.png  — Luffy Design 2 (inactive)
 *   /public/products/luiffy3.png  — Luffy Design 3 (inactive, exact spelling)
 */

export const ASSETS = {
  /* ── Hero editorial collage ── */
  heroLeft:   "/products/luffy.png",      // Product image — Luffy active launch
  heroCenter: "/products/luffy.png",      // Dominant hero — actual product
  heroRight:  "/products/luffy.png",      // Strip — same product, different crop

  /* ── Anime Edit section ── */
  animeMain:   "/products/luffy.png",     // Primary gallery — Luffy
  animeSecond: "/products/gojo.png",      // Secondary staggered — Gojo (coming soon)

  /* ── Classic Edit section ── */
  classicLifestyle: "/cat_single.png",    // Legacy lifestyle placeholder

  /* ── Details / Fabric section ── */
  fabricTall:  "/material_touch.png",
  fabricSq1:   "/material_craft.png",
  fabricSq2:   "/material_hygiene.png",
};

export { ASSETS as default };
