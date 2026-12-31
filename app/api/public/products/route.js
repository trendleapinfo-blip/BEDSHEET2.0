/**
 * GET /api/public/products
 *
 * Public read-only product catalogue.
 * Returns active or upcoming non-archived products with safe storefront fields.
 * Pricing comes from the database — no hardcoded values.
 *
 * Current prices and availability are requested without CDN caching.
 */

import { NextResponse } from "next/server";
import Inventory from "@/models/D2CInventory";
import dbConnect from "@/lib/db";
import D2CProduct from "@/models/D2CProduct";
import { productImagePath, compareAvailability } from "@/lib/d2cDisplay";
import { publishedProducts } from "@/lib/d2cCollections";

// Safe fields exposed to the public storefront
const PUBLIC_FIELDS = {
  _id: 0,
  productId: 1,
  name: 1,
  shortName: 1,
  collection: 1,
  collectionLabel: 1,
  price: 1,
  mrp: 1,
  description: 1,
  shortDescription: 1,
  fabricDetails: 1,
  includes: 1,
  careInstructions: 1,
  primaryImage: 1,
  galleryImages: 1,
  availableSizes: 1,
  isActive: 1,
  isComingSoon: 1,
  isFeatured: 1,
  isNew: 1,
  isTestPrice: 1,
  tags: 1,
  sortOrder: 1,
  // Explicitly excluded: priceHistory, specifications details, internal flags
};

export async function GET() {
  try {
    await dbConnect();

    const products = await D2CProduct.find(
      { isArchived: { $ne: true }, $or: [{isActive:true},{isComingSoon:true}] },
      PUBLIC_FIELDS
    )
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    const stock = await Inventory.find({productId:{$in:products.map(p=>p.productId)}}).select("_id availableQty").lean();
    const byId = new Map(stock.map(s=>[s._id,s.availableQty]));
    const testAllowed = process.env.NODE_ENV === "development" && process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_");
    const visible = products.map(p=>{
      const validPrice = Number.isSafeInteger(p.price) && p.price>0 && Number.isSafeInteger(p.mrp) && p.mrp>=p.price &&
        (testAllowed || (!p.isTestPrice && p.price!==1));
      const stockedSizes = (p.availableSizes || []).filter(s=> (byId.get(p.productId+":"+s) ?? 0)>0);
      const available = Boolean(p.isActive && p.isComingSoon===false && validPrice && stockedSizes.length);
      return {
        ...p,
        primaryImage: productImagePath(p.primaryImage),
        galleryImages: Array.isArray(p.galleryImages)
          ? p.galleryImages.map(productImagePath).filter(Boolean)
          : [],
        available,
        stockedSizes,
        price: available ? p.price : null,
        mrp: available ? p.mrp : null,
      };
    });
    const catalogue = await publishedProducts(visible);
    return NextResponse.json(
      { success: true, products: catalogue.sort(compareAvailability) },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/public/products]", error);
    return NextResponse.json(
      { error: "Unable to load products." },
      { status: 500 }
    );
  }
}
