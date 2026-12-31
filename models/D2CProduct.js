import mongoose from "mongoose";

/**
 * D2CProduct — Database-driven product catalogue for ClosetRush D2C.
 *
 * This model is the authoritative source for product metadata and pricing.
 * Replaces hardcoded values in lib/productPrices.js and lib/productCatalogPricing.js.
 *
 * Fields used at checkout are immutable on paid orders (snapshots are stored in
 * Checkout and Order line items).
 */

const PriceHistorySchema = new mongoose.Schema(
  {
    previousPrice: { type: Number, required: true },
    previousMrp:   { type: Number, required: true },
    newPrice:      { type: Number, required: true },
    newMrp:        { type: Number, required: true },
    changedBy:     { type: String, default: null },  // admin userId
    changedAt:     { type: Date,   default: Date.now },
    note:          { type: String, default: "" },
  },
  { _id: false }
);

const D2CProductSchema = new mongoose.Schema(
  {
    // Stable external ID — matches existing order/checkout records
    productId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    shortName: {
      type: String,
      trim: true,
      default: "",
    },

    collection: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      default: "anime",
    },

    collectionLabel: {
      type: String,
      trim: true,
      default: "",
    },

    // ── Pricing (stored as integer rupees, never paise) ──
    price: {
      type: Number,
      required: true,
      min: 1,
    },

    mrp: {
      type: Number,
      required: true,
      min: 1,
    },

    priceHistory: {
      type: [PriceHistorySchema],
      default: [],
    },

    // ── Description ─────────────────────────────────────
    description: {
      type: String,
      default: "",
    },

    shortDescription: {
      type: String,
      default: "",
    },

    fabricDetails: {
      type: String,
      default: "",
    },

    includes: {
      type: [String],
      default: [],
    },

    careInstructions: {
      type: String,
      default: "Machine wash cold. Tumble dry low. Do not bleach.",
    },

    specifications: {
      type: Map,
      of: String,
      default: {},
    },

    // ── Images ──────────────────────────────────────────
    // primaryImage: path relative to /public, e.g. "/products/luffy.png"
    primaryImage: {
      type: String,
      default: "",
    },

    // Additional gallery images (ordered)
    galleryImages: {
      type: [String],
      default: [],
    },

    // ── Sizes ───────────────────────────────────────────
    availableSizes: {
      type: [String],
      enum: ["single", "double", "queen", "king"],
      default: ["single"],
    },

    // ── Visibility and status ────────────────────────────
    isActive: {
      type: Boolean,
      default: false,
    },

    isComingSoon: {
      type: Boolean,
      default: false,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    isNew: {
      type: Boolean,
      default: false,
    },

    // Soft delete — never hard-delete products referenced by historical orders
    isArchived: {
      type: Boolean,
      default: false,
    },

    // ── Flags ───────────────────────────────────────────
    // Admin warning: price is in test mode (₹1)
    isTestPrice: {
      type: Boolean,
      default: false,
    },

    // Tags for filtering
    tags: {
      type: [String],
      default: [],
    },

    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);

// Allow fast catalogue queries
D2CProductSchema.index({ isActive: 1, isArchived: 1 });
D2CProductSchema.index({ collection: 1, isActive: 1 });

export default mongoose.models.D2CProduct ||
  mongoose.model("D2CProduct", D2CProductSchema);
