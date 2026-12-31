import mongoose from "mongoose";

/**
 * Checkout — ephemeral server-side checkout record.
 *
 * Created when a customer initiates payment.
 * Binds the authenticated user, validated line items, and computed amounts
 * to a Razorpay order ID before any browser callback can be trusted.
 *
 * During payment verification, orderDetails are read from this record —
 * NOT from the browser request body — preventing price manipulation.
 *
 * Status lifecycle:
 *   PENDING  → Checkout record created, Razorpay order not yet created.
 *   AWAITING → Razorpay order created, customer sent to payment page.
 *   PROCESSING → A captured payment is being finalized.
 *   RECONCILIATION_REQUIRED → A captured or ambiguous payment needs retry/recovery.
 *   PAID     → Payment verified and Order created.
 *   FAILED   → Payment failed or was cancelled.
 *   EXPIRED  → Only an abandoned pre-payment checkout is eligible for expiration.
 *
 * Index requirements (apply via Atlas UI or migration script — not auto-created):
 *   1. { razorpayOrderId: 1 } unique sparse
 *   2. { userId: 1, status: 1, createdAt: -1 }
 *   3. { expiresAt: 1 } TTL expireAfterSeconds: 0
 *      — expires only PENDING records; expiresAt is cleared once a Razorpay
 *        order exists, so captured/ambiguous payments remain recoverable.
 */
const LineItemSchema = new mongoose.Schema(
  {
    productId:       { type: String, required: true, trim: true },
    productName:     { type: String, required: true, trim: true },
    collection:      { type: String, trim: true },
    sizeId:          { type: String, required: true, trim: true },
    qty:             { type: Number, required: true, min: 1 },
    unitPriceRupees: { type: Number, required: true },
    lineTotalRupees: { type: Number, required: true },
  },
  { _id: false }
);

const CheckoutSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    lineItems: {
      type: [LineItemSchema],
      required: true,
    },
    couponCode: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
    },
    discountRupees: {
      type: Number,
      default: 0,
    },
    subtotalRupees: {
      type: Number,
      required: true,
    },
    totalRupees: {
      type: Number,
      required: true,
    },
    shippingRupees: {
      type: Number,
      required: true,
      default: 0,
    },
    // Paise fields used for Razorpay — GST-inclusive amount
    totalPaise: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "INR",
      enum: ["INR"],
    },
    // GST breakdown (computed server-side at checkout creation)
    taxableAmountRupees: { type: Number, default: null },
    gstRupees:    { type: Number, default: 0 },
    cgstRupees:   { type: Number, default: 0 },
    sgstRupees:   { type: Number, default: 0 },
    igstRupees:   { type: Number, default: 0 },
    gstRatePercent: { type: Number, default: 5 },
    taxType:      { type: String, enum: ["IGST", "CGST_SGST"], default: "IGST" },
    buyerState:   { type: String, trim: true, default: null },
    supplierGSTIN: { type: String, default: "09AAMCC7044F1ZI" },
    supplierState: { type: String, default: "Uttar Pradesh" },
    placeOfSupply: { type: String, trim: true, default: null },
    invoiceDate:  { type: Date, default: null },
    // Delivery details collected at checkout
    deliveryName:     { type: String, trim: true },
    deliveryPhone:    { type: String, trim: true },
    deliveryEmail:    { type: String, trim: true, lowercase: true },
    deliveryAddress:  { type: String, trim: true },
    deliveryCity:    { type: String, trim: true, default: null },
    deliveryState:   { type: String, trim: true, default: null },
    deliveryPincode: { type: String, trim: true, default: null },
    // Razorpay order ID — set after Razorpay order creation
    razorpayOrderId: {
      type: String,
      default: null,
      trim: true,
      sparse: true,
      // Add a unique sparse index only after auditing existing checkout records.
    },
    razorpayPaymentId: {
      type: String,
      default: null,
      trim: true,
    },
    processingAt: {
      type: Date,
      default: null,
    },
    abandonedAt: {
  type: Date,
  default: null,
},
    expiresAt: {
      type: Date,
      default: null,
    },
    // isBuyNow: true when from Buy Now button (skips shared cart)
    isBuyNow: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["PENDING", "AWAITING", "PROCESSING", "RECONCILIATION_REQUIRED", "PAID", "FAILED", "EXPIRED"],
      default: "PENDING",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Checkout || mongoose.model("Checkout", CheckoutSchema);
