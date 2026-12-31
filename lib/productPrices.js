/**
 * ClosetRush — Server-Side Product Price Catalogue
 *
 * Pricing is loaded from MongoDB (D2CProduct model) at checkout time.
 * the admin inventory route that imports it synchronously.
 *
 * IMPORTANT: validateAndPriceCart is now async and loads live prices
 * from the database. All callers must await it.
 *
 * NEVER import this file client-side.
 */

import dbConnect from "@/lib/db";
import { publishedProducts } from "@/lib/d2cCollections";

/** @typedef {{ id: string, name: string, collection: string, price: number, mrp: number, available: boolean, isComingSoon: boolean, sizes: string[] }} ServerProduct */

/**
 * Prices here are TESTING prices (₹1). Production prices are set via admin.
 * @type {Record<string, ServerProduct>}
 */
export const SERVER_CATALOGUE = {
  "prod-anime-001": {
    id:           "prod-anime-001",
    name:         "Luffy Anime Bedsheet Set",
    collection:   "anime",
    price:        1,
    mrp:          1,
    available:    true,
    isComingSoon: false,
    sizes:        ["single"],
  },
  "prod-anime-gojo": {
    id:           "prod-anime-gojo",
    name:         "Gojo Anime Bedsheet Set",
    collection:   "anime",
    price:        1,
    mrp:          1,
    available:    false,
    isComingSoon: true,
    sizes:        ["single"],
  },
  "prod-anime-luffy-2": {
    id:           "prod-anime-luffy-2",
    name:         "Luffy Anime Bedsheet Set - Design 2",
    collection:   "anime",
    price:        1,
    mrp:          1,
    available:    false,
    isComingSoon: true,
    sizes:        ["single"],
  },
  "prod-anime-luffy-3": {
    id:           "prod-anime-luffy-3",
    name:         "Luffy Anime Bedsheet Set - Design 3",
    collection:   "anime",
    price:        1,
    mrp:          1,
    available:    false,
    isComingSoon: true,
    sizes:        ["single"],
  },
  // Legacy IDs — preserved for historical order references
  "prod-anime-002": {
    id:           "prod-anime-002",
    name:         "Anime Character Print Set",
    collection:   "anime",
    price:        1399,
    mrp:          1699,
    available:    false,
    isComingSoon: true,
    sizes:        ["single", "double", "queen", "king"],
  },
  "prod-classic-001": {
    id:           "prod-classic-001",
    name:         "Classic Minimal Bedsheet Set",
    collection:   "classic",
    price:        999,
    mrp:          1299,
    available:    false,
    isComingSoon: false,
    sizes:        ["single", "double", "queen", "king"],
  },
  "prod-classic-002": {
    id:           "prod-classic-002",
    name:         "Botanical Print Bedsheet Set",
    collection:   "classic",
    price:        1099,
    mrp:          1399,
    available:    false,
    isComingSoon: false,
    sizes:        ["single", "double", "queen", "king"],
  },
};

/** Valid size identifiers */
const VALID_SIZES = new Set(["single", "double", "queen", "king"]);

/** Maximum quantity per line item */
const MAX_QTY_PER_ITEM = 10;

/**
 * Load live product catalogue from MongoDB.
 */
async function loadLiveCatalogue({ forCheckout = false } = {}) {
  await dbConnect();
  const {default: Product} = await import("@/models/D2CProduct");
  const {default: Inventory} = await import("@/models/D2CInventory");
  const rows = await Product.find({isArchived: {$ne:true},isActive:true,isComingSoon:false})
    .select("productId name collection price mrp isTestPrice availableSizes").lean();
  const stock = await Inventory.find({productId:{$in:rows.map(p=>p.productId)}})
    .select("_id availableQty").lean();
  const quantities = new Map(stock.map(s=>[s._id,s.availableQty]));
  const result = Object.create(null);
  // Inventory still needs the full list. Reject hidden items even in a saved cart.
  const eligible = forCheckout ? await publishedProducts(rows) : rows;
  for (const p of eligible) {
    const sizes = p.availableSizes || [];
    const testAllowed = process.env.NODE_ENV === "development" &&
      process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_");
    const valid = Number.isSafeInteger(p.price) && p.price > 0 &&
      Number.isSafeInteger(p.mrp) && p.mrp >= p.price;
    if (!valid || ((p.isTestPrice || p.price === 1) && !testAllowed)) continue;
    result[p.productId] = {
      id:p.productId,name:p.name,collection:p.collection,price:p.price,mrp:p.mrp,
      available:true,isComingSoon:false,sizes,
      stock:Object.fromEntries(sizes.map(s=>[s,quantities.get(p.productId+":"+s) ?? 0]))
    };
  }
  return result;
}

export async function validateAndPriceCart(items) {
  if (!Array.isArray(items) || !items.length) return {ok:false,error:"Cart is empty."};
  let catalogue;
  try { catalogue = await loadLiveCatalogue({ forCheckout: true }); }
  catch { return {ok:false,error:"Prices or inventory are unavailable. Please retry."}; }
  const requested = new Map();
  const lineItems = [];
  let subtotalPaise = 0;

  for (const item of items) {
    const { productId, sizeId, qty } = item || {};
    if (typeof productId !== "string" || typeof sizeId !== "string" || !Number.isSafeInteger(qty))
      return {ok:false,error:"Invalid cart item."};

    const product = catalogue[productId];
    if (!product) {
      return { ok: false, error: `Product not found: ${productId}` };
    }

    if (product.isComingSoon) {
      return { ok: false, error: `"${product.name}" is not yet available for purchase.` };
    }
    if (!product.available) {
      return { ok: false, error: `"${product.name}" is currently unavailable.` };
    }

    if (!VALID_SIZES.has(sizeId)) {
      return { ok: false, error: `Invalid size "${sizeId}" for product "${product.name}".` };
    }
    if (!product.sizes.includes(sizeId)) {
      return { ok: false, error: `Size "${sizeId}" is not available for "${product.name}".` };
    }

    const parsedQty = qty;
    const key = productId + ":" + sizeId;
    const sum = (requested.get(key) || 0) + qty;
    if (sum > MAX_QTY_PER_ITEM || !Number.isSafeInteger(product.stock[sizeId]) || sum > product.stock[sizeId])
      return {ok:false,error:"Requested quantity is unavailable."};
    requested.set(key,sum);
    if (!Number.isFinite(parsedQty) || parsedQty < 1) {
      return { ok: false, error: `Invalid quantity for "${product.name}".` };
    }
    if (parsedQty > MAX_QTY_PER_ITEM) {
      return { ok: false, error: `Maximum quantity per item is ${MAX_QTY_PER_ITEM}.` };
    }

    const unitPricePaise  = Math.round(product.price * 100);
    const lineTotalPaise  = unitPricePaise * parsedQty;
    subtotalPaise        += lineTotalPaise;

    lineItems.push({
      productId,
      productName:      product.name,
      collection:       product.collection,
      sizeId,
      qty:              parsedQty,
      unitPriceRupees:  product.price,
      lineTotalRupees:  product.price * parsedQty,
      unitPricePaise,
      lineTotalPaise,
    });
  }

  return { ok: true, lineItems, subtotalPaise };
}

/**
 * Synchronous price lookup for a single product (used by admin inventory).
 * Returns static fallback price — do not use for checkout.
 */
export function getPriceForProduct(productId) {
  return SERVER_CATALOGUE[productId] || null;
}

/**
 * Exported alias for modules that import getProductPrices.
 */
export { loadLiveCatalogue as getProductPrices };
