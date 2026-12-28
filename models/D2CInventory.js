import mongoose from "mongoose";

const AdjustmentSchema = new mongoose.Schema(
  {
    previousQty: {
      type: Number,
      default: null,
    },
    newQty: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    adminId: {
      type: String,
      default: null,
    },
    adjustedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const D2CInventorySchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },

    productId: {
      type: String,
      required: true,
      index: true,
    },

    sizeId: {
      type: String,
      required: true,
      enum: ["single", "double", "queen", "king"],
    },

    availableQty: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    reservedQty: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    allocatedQty: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
      validate: Number.isSafeInteger,
    },

    revision: {
      type: Number,
      default: 1,
    },

    recentAdjustments: {
      type: [AdjustmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.D2CInventory ||
  mongoose.model("D2CInventory", D2CInventorySchema);