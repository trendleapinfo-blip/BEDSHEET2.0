/**
 * GET   /api/admin/products/[id]   — fetch one product by productId
 * PATCH /api/admin/products/[id]   — update product fields (allowlisted)
 */

import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/adminAuth";
import dbConnect from "@/lib/db";
import D2CProduct from "@/models/D2CProduct";
import { resolveGroup } from "@/lib/d2cCollections";

export async function GET(request, { params }) {
  try {
    const admin = await verifyAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    await dbConnect();

    const { id } = await params;
    const product = await D2CProduct.findOne({ productId: id }).lean();

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const group = await resolveGroup(product.collection ?? "anime");
    if (group) product.collectionLabel = group.label;
    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error("[GET /api/admin/products/[id]]", error);
    return NextResponse.json({ error: "Unable to load product." }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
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

    await dbConnect();

    const { id } = await params;
    const product = await D2CProduct.findOne({ productId: id });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    // Explicit allowlist — never blindly apply body to document
    const allowed = [
      "name", "shortName",
      "description", "shortDescription", "fabricDetails", "includes",
      "careInstructions", "specifications",
      "primaryImage", "galleryImages",
      "availableSizes",
      "isActive", "isComingSoon", "isFeatured", "isNew", "isArchived",
      "tags", "sortOrder",
    ];

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    const updates = {};
    if ("collection" in body || "collectionLabel" in body) {
      const group = await resolveGroup("collection" in body ? body.collection : (product.collection ?? "anime"));
      if (!group) {
        return NextResponse.json({ error: "Select an existing collection." }, { status: 400 });
      }
      updates.collection = group.id;
      updates.collectionLabel = group.label;
    }
    for (const key of allowed) {
      if (key in body) updates[key] = body[key];
    }

    // Pricing is handled separately with history tracking
    if ("price" in body || "mrp" in body) {
      const newPrice = "price" in body ? Number(body.price) : product.price;
      const newMrp   = "mrp"   in body ? Number(body.mrp)   : product.mrp;

      if (!Number.isFinite(newPrice) || newPrice < 1 || !Number.isInteger(newPrice)) {
        return NextResponse.json({ error: "Price must be a positive integer (rupees)." }, { status: 400 });
      }
      if (!Number.isFinite(newMrp) || newMrp < 1 || !Number.isInteger(newMrp)) {
        return NextResponse.json({ error: "MRP must be a positive integer (rupees)." }, { status: 400 });
      }
      if (newMrp < newPrice) {
        return NextResponse.json({ error: "MRP must be greater than or equal to the selling price." }, { status: 400 });
      }

      // Record price history if either value changed
      if (newPrice !== product.price || newMrp !== product.mrp) {
        const historyEntry = {
          previousPrice: product.price,
          previousMrp:   product.mrp,
          newPrice,
          newMrp,
          changedBy: String(admin._id),
          changedAt: new Date(),
          note: body.priceChangeNote || "",
        };

        await D2CProduct.findByIdAndUpdate(product._id, {
          $push: {
            priceHistory: {
              $each: [historyEntry],
              $slice: -50, // keep last 50 price changes
            },
          },
        });
      }

      updates.price = newPrice;
      updates.mrp   = newMrp;
      // Auto-flag test price
      updates.isTestPrice = newPrice === 1;
    }

    const updated = await D2CProduct.findByIdAndUpdate(
      product._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    return NextResponse.json({ success: true, product: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/products/[id]]", error);
    return NextResponse.json({ error: "Unable to update product." }, { status: 500 });
  }
}
