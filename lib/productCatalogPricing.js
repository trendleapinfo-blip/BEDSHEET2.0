/**
 * ClosetRush — Product Catalog Pricing
 *
 * This file previously contained hardcoded prices. Pricing is now
 * stored in MongoDB (D2CProduct model) and managed via the admin dashboard.
 *
 * This module retains the PRODUCT_CATALOG_PRICING export for backward
 * compatibility with any imports that have not yet migrated.
 * These are the STATIC FALLBACK values only — not production prices.
 *
 * Production prices are set via: Admin Dashboard → Products tab.
 */
export const PRODUCT_CATALOG_PRICING = Object.freeze({
  // Current active product — TESTING PRICE. Set production price in admin.
  "prod-anime-001":   { price: 1,    mrp: 1    },
  // Inactive products — prices to be configured before activation
  "prod-anime-gojo":  { price: 1,    mrp: 1    },
  "prod-anime-luffy-2": { price: 1,  mrp: 1    },
  "prod-anime-luffy-3": { price: 1,  mrp: 1    },
  // Legacy IDs — preserved for historical order references
  "prod-anime-002":   { price: 1399, mrp: 1699 },
  "prod-classic-001": { price: 999,  mrp: 1299 },
  "prod-classic-002": { price: 1099, mrp: 1399 },
});
