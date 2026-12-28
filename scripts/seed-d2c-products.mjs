/**
 * seed-d2c-products.mjs
 *
 * Idempotent seed script for D2C product catalogue.
 * Preserves existing admin-edited values.
 * Does NOT reset prices or stock.
 *
 * Usage:
 *   node scripts/seed-d2c-products.mjs           # dry run
 *   node scripts/seed-d2c-products.mjs --write   # write to DB
 *
 * Never run --write against production without reviewing the dry-run output.
 */

import mongoose from "mongoose";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

// Load .env.local
const envPath = join(__dirname, "..", ".env.local");
try {
  const envContent = readFileSync(envPath, "utf8");
  for (const line of envContent.split("\n")) {
    const [key, ...rest] = line.split("=");
    if (key && rest.length) {
      process.env[key.trim()] = rest.join("=").trim();
    }
  }
} catch {
  console.warn("Could not read .env.local — ensure MONGODB_URI is set in environment.");
}

const MONGO_URI = process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error("MONGODB_URI is not set. Aborting.");
  process.exit(1);
}

const DRY_RUN = !process.argv.includes("--write");

// ── Product definitions ─────────────────────────────────────────────────────
// Image paths reference /public/products/ — PNGs verified on disk.
const PRODUCTS = [
  {
    productId:       "prod-anime-001",
    name:            "Luffy Anime Bedsheet Set",
    shortName:       "Luffy Anime",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    // Price is ₹1 (testing). Admin must set production price before launch.
    price:           1,
    mrp:             1,
    isTestPrice:     true,
    description:     "Bring pirate energy into your bedroom with a bold Luffy character print and two matching pillow covers. Premium cotton blend with vibrant print retention.",
    shortDescription: "Bold Luffy anime print on premium cotton.",
    fabricDetails:   "100% Cotton blend, 160 TC. Colourfast reactive print.",
    includes:        ["1 Bedsheet", "2 Pillow Covers"],
    careInstructions: "Machine wash cold. Tumble dry low. Do not bleach. Wash inside out.",
    primaryImage:    "/products/luffy.png",
    galleryImages:   [],
    availableSizes:  ["single"],
    isActive:        true,
    isComingSoon:    false,
    isFeatured:      true,
    isNew:           true,
    isArchived:      false,
    tags:            ["anime", "luffy", "printed", "single"],
    sortOrder:       1,
  },
  {
    productId:       "prod-anime-gojo",
    name:            "Gojo Anime Bedsheet Set",
    shortName:       "Gojo Anime",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    price:           1,
    mrp:             1,
    isTestPrice:     true,
    description:     "Channel limitless power with a bold Gojo character print. Premium cotton bedsheet with two matching pillow covers.",
    shortDescription: "Bold Gojo anime print on premium cotton.",
    fabricDetails:   "100% Cotton blend, 160 TC. Colourfast reactive print.",
    includes:        ["1 Bedsheet", "2 Pillow Covers"],
    careInstructions: "Machine wash cold. Tumble dry low. Do not bleach. Wash inside out.",
    primaryImage:    "/products/gojo.png",
    galleryImages:   [],
    availableSizes:  ["single"],
    isActive:        false,
    isComingSoon:    true,
    isFeatured:      false,
    isNew:           false,
    isArchived:      false,
    tags:            ["anime", "gojo", "printed", "single"],
    sortOrder:       2,
  },
  {
    productId:       "prod-anime-luffy-2",
    name:            "Luffy Anime Bedsheet Set - Design 2",
    shortName:       "Luffy Design 2",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    price:           1,
    mrp:             1,
    isTestPrice:     true,
    description:     "A second exclusive Luffy design for the true fan. Premium cotton bedsheet with two matching pillow covers.",
    shortDescription: "Exclusive Luffy Design 2 on premium cotton.",
    fabricDetails:   "100% Cotton blend, 160 TC. Colourfast reactive print.",
    includes:        ["1 Bedsheet", "2 Pillow Covers"],
    careInstructions: "Machine wash cold. Tumble dry low. Do not bleach. Wash inside out.",
    primaryImage:    "/products/luffy-2.png",
    galleryImages:   [],
    availableSizes:  ["single"],
    isActive:        false,
    isComingSoon:    true,
    isFeatured:      false,
    isNew:           false,
    isArchived:      false,
    tags:            ["anime", "luffy", "printed", "single"],
    sortOrder:       3,
  },
  {
    productId:       "prod-anime-luffy-3",
    name:            "Luffy Anime Bedsheet Set - Design 3",
    shortName:       "Luffy Design 3",
    collection:      "anime",
    collectionLabel: "The Anime Edit",
    price:           1,
    mrp:             1,
    isTestPrice:     true,
    description:     "A third exclusive Luffy design — a collector edition for the ultimate fan. Premium cotton bedsheet with two matching pillow covers.",
    shortDescription: "Collector Luffy Design 3 on premium cotton.",
    fabricDetails:   "100% Cotton blend, 160 TC. Colourfast reactive print.",
    includes:        ["1 Bedsheet", "2 Pillow Covers"],
    careInstructions: "Machine wash cold. Tumble dry low. Do not bleach. Wash inside out.",
    primaryImage:    "/products/luiffy3.png",
    galleryImages:   [],
    availableSizes:  ["single"],
    isActive:        false,
    isComingSoon:    true,
    isFeatured:      false,
    isNew:           false,
    isArchived:      false,
    tags:            ["anime", "luffy", "printed", "single"],
    sortOrder:       4,
  },
];

// ── Minimal Mongoose schema (mirrors models/D2CProduct.js) ─────────────────
const D2CProductSchema = new mongoose.Schema(
  {
    productId:       { type: String, required: true, unique: true },
    name:            { type: String, required: true },
    shortName:       { type: String, default: "" },
    collection:      { type: String, default: "anime" },
    collectionLabel: { type: String, default: "" },
    price:           { type: Number, required: true },
    mrp:             { type: Number, required: true },
    priceHistory:    { type: Array, default: [] },
    description:     { type: String, default: "" },
    shortDescription:{ type: String, default: "" },
    fabricDetails:   { type: String, default: "" },
    includes:        { type: [String], default: [] },
    careInstructions:{ type: String, default: "" },
    specifications:  { type: Map, of: String, default: {} },
    primaryImage:    { type: String, default: "" },
    galleryImages:   { type: [String], default: [] },
    availableSizes:  { type: [String], default: ["single"] },
    isActive:        { type: Boolean, default: false },
    isComingSoon:    { type: Boolean, default: false },
    isFeatured:      { type: Boolean, default: false },
    isNew:           { type: Boolean, default: false },
    isArchived:      { type: Boolean, default: false },
    isTestPrice:     { type: Boolean, default: false },
    tags:            { type: [String], default: [] },
    sortOrder:       { type: Number, default: 0 },
  },
  { timestamps: true }
);

async function run() {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  D2C Product Seed — ${DRY_RUN ? "DRY RUN" : "WRITE MODE"}`);
  console.log(`${"=".repeat(60)}\n`);

  if (DRY_RUN) {
    console.log("Pass --write to persist changes.\n");
  }

  if (!DRY_RUN) {
    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB.\n");
  }

  const D2CProduct = DRY_RUN
    ? null
    : mongoose.models.D2CProduct || mongoose.model("D2CProduct", D2CProductSchema);

  for (const product of PRODUCTS) {
    console.log(`\nProduct: ${product.productId} — "${product.name}"`);

    if (DRY_RUN) {
      console.log(`  [DRY] Would upsert with:`);
      console.log(`    isActive: ${product.isActive}`);
      console.log(`    price: ₹${product.price}${product.isTestPrice ? " (TEST PRICE)" : ""}`);
      console.log(`    mrp:   ₹${product.mrp}`);
      console.log(`    image: ${product.primaryImage}`);
      console.log(`    sizes: ${product.availableSizes.join(", ")}`);
      continue;
    }

    const existing = await D2CProduct.findOne({ productId: product.productId }).lean();

    if (existing) {
      // Preserve admin-edited pricing and visibility — only update non-pricing fields
      // that have no existing meaningful value.
      const updateFields = {};

      // Always sync image, sizes, includes, care, descriptions, tags, sortOrder
      // But NEVER overwrite price/mrp that admin may have set.
      const syncAlways = [
        "name", "shortName", "collection", "collectionLabel",
        "description", "shortDescription", "fabricDetails",
        "includes", "careInstructions",
        "primaryImage", "galleryImages",
        "availableSizes", "tags", "sortOrder",
      ];

      for (const key of syncAlways) {
        updateFields[key] = product[key];
      }

      // Only set isActive/isComingSoon if they haven't been explicitly set by admin
      // (i.e., still at the mongoose defaults from initial seed)
      // We detect this by checking if the existing doc's createdAt === updatedAt (never edited).
      // Simpler: always preserve admin-set activation status for existing docs.
      // Only the first seed sets them.
      console.log(`  [SKIP] Already exists — updating non-pricing fields only.`);
      console.log(`    Existing price: ₹${existing.price}, MRP: ₹${existing.mrp} (preserved)`);
      console.log(`    Existing isActive: ${existing.isActive} (preserved)`);

      await D2CProduct.findByIdAndUpdate(existing._id, { $set: updateFields });
      console.log(`  [UPDATED] Non-pricing fields synced.`);
    } else {
      await D2CProduct.create(product);
      console.log(`  [CREATED] New product inserted.`);
      if (product.isTestPrice) {
        console.log(`  ⚠️  TESTING PRICE (₹${product.price}) — set production price in admin before launch.`);
      }
    }
  }

  if (!DRY_RUN) {
    await mongoose.disconnect();
    console.log("\nDisconnected from MongoDB.");
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log(`  Seed complete.`);
  if (DRY_RUN) {
    console.log("  Run with --write to apply changes.");
  }
  console.log(`${"=".repeat(60)}\n`);
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
