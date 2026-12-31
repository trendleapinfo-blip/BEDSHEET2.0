/**
 * GET  /api/admin/products  — list all products (including inactive/archived)
 * POST /api/admin/products  — create a new product
 */

import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/adminAuth";
import dbConnect from "@/lib/db";
import D2CProduct from "@/models/D2CProduct";
import { readGroups, resolveGroup } from "@/lib/d2cCollections";

export async function GET() {
  try {
    const admin = await verifyAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    await dbConnect();

    const products = await D2CProduct.find({})
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    const labels = new Map((await readGroups()).map(g => [g.id, g.label]));
    for (const p of products) {
      p.collectionLabel = labels.get(p.collection ?? "anime") ?? p.collectionLabel;
    }
    return NextResponse.json(
      { success: true, products },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[GET /api/admin/products]", error);
    return NextResponse.json({ error: "Unable to load products." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const {
      productId,
      name,
      shortName,
      collection = "anime",
      price,
      mrp,
      description,
      shortDescription,
      fabricDetails,
      includes,
      careInstructions,
      specifications,
      primaryImage,
      galleryImages,
      availableSizes,
      isActive,
      isComingSoon,
      isFeatured,
      isNew,
      isTestPrice,
      tags,
      sortOrder,
    } = body ?? {};

    if (!productId?.trim()) {
      return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
    }
    if (!name?.trim()) {
      return NextResponse.json({ error: "Product name is required." }, { status: 400 });
    }

    const priceNum = Number(price);
    const mrpNum   = Number(mrp);

    if (!Number.isFinite(priceNum) || priceNum < 1 || !Number.isInteger(priceNum)) {
      return NextResponse.json({ error: "Price must be a positive integer (rupees)." }, { status: 400 });
    }
    if (!Number.isFinite(mrpNum) || mrpNum < 1 || !Number.isInteger(mrpNum)) {
      return NextResponse.json({ error: "MRP must be a positive integer (rupees)." }, { status: 400 });
    }
    if (mrpNum < priceNum) {
      return NextResponse.json({ error: "MRP must be greater than or equal to the selling price." }, { status: 400 });
    }

    await dbConnect();

    const group = await resolveGroup(collection);
    if (!group) {
      return NextResponse.json({ error: "Select an existing collection." }, { status: 400 });
    }

    const existing = await D2CProduct.findOne({ productId: productId.trim() }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `Product ID "${productId.trim()}" already exists.` },
        { status: 409 }
      );
    }

    const product = await D2CProduct.create({
      productId: productId.trim(),
      name: name.trim(),
      shortName: shortName?.trim() || "",
      collection: group.id,
      collectionLabel: group.label,
      price: priceNum,
      mrp: mrpNum,
      description: description?.trim() || "",
      shortDescription: shortDescription?.trim() || "",
      fabricDetails: fabricDetails?.trim() || "",
      includes: Array.isArray(includes) ? includes : [],
      careInstructions: careInstructions?.trim() || "Machine wash cold. Tumble dry low. Do not bleach.",
      specifications: specifications || {},
      primaryImage: primaryImage?.trim() || "",
      galleryImages: Array.isArray(galleryImages) ? galleryImages : [],
      availableSizes: Array.isArray(availableSizes) ? availableSizes : ["single"],
      isActive: Boolean(isActive),
      isComingSoon: Boolean(isComingSoon),
      isFeatured: Boolean(isFeatured),
      isNew: Boolean(isNew),
      isTestPrice: priceNum === 1 || Boolean(isTestPrice),
      tags: Array.isArray(tags) ? tags : [],
      sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
    });

    return NextResponse.json({ success: true, product }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/products]", error);
    return NextResponse.json({ error: "Unable to create product." }, { status: 500 });
  }
}
