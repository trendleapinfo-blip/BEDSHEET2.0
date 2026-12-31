import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    bundleOrderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      immutable: true,
    },
    invoice: {
      number: { type: String, trim: true },
      issuedAt: { type: Date },
      currency: { type: String, default: "INR" },
      description: { type: String, trim: true },
      subtotal: { type: Number },
      discount: { type: Number, default: 0 },
      taxableAmount: { type: Number },
      gst: { type: Number, default: 0 },
      deposit: { type: Number, default: 0 },
      total: { type: Number },
    },
    userId: {
      type: String,
      trim: true,
    },
    userName: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
    },
    bundleName: {
      type: String,
      required: true,
      trim: true,
    },
    duration: {
      type: String,
      default: "—",
    },
    finalPrice: {
      type: Number,
      required: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plan',
    },
    durationMonths: {
      type: Number,
    },
    calculatedRent: {
      type: Number,
    },
    depositCharged: {
      type: Number,
    },
    gst: {
      type: Number,
      default: 0,
    },
    depositStatus: {
      type: String,
      default: "PENDING",
    },
    subscriptionStatus: {
      type: String,
      default: "PENDING",
    },
    totalAmount: {
      type: Number,
    },
    wmsBundleId: {
      type: String,
      trim: true,
    },
    dispatchedAt: {
      type: Date,
    },
    // ── deliveredAt: set once on first confirmed delivery transition.
    // Never reset — preserves the return window start date.
    // NULL for historical orders and undelivered orders.
    // Orders where deliveredAt is null and status is DELIVERED are
    // flagged as MANUAL_ELIGIBILITY_REVIEW for return purposes.
    deliveredAt: {
      type: Date,
      default: null,
    },
    dispatchStatus: {
      type: String,
      default: "DISPATCHED",
    },
    couponCode: {
      type: String,
      default: null,
      trim: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "CANCELLED", "PENDING", "DELIVERED", "EXPIRED"],
      default: "ACTIVE",
    },
    swapCycle: {
      type: String,
      default: "Monthly Swap",
    },
    paymentStyle: {
      type: String,
      default: "Monthly",
    },
    orderCategory: {
      type: String,
      enum: ["B2C", "B2B"],
      default: "B2C",
    },
    frequency: {
      type: String,
      enum: ["ALL_AT_ONCE", "WEEKLY_SWAP", "MONTHLY_SWAP"],
      default: "ALL_AT_ONCE",
    },
    agreementSignedAt: {
      type: Date,
    },
    agreementSignedBy: {
      type: String,
      trim: true,
    },
    orderType: {
      type: String,
      enum: ["RENT", "BUY"],
      default: "RENT",
    },
    itemTier: {
      type: String,
      enum: ["BASIC", "PREMIUM"],
      default: "BASIC",
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    deliveryAddress: {
      type: String,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      trim: true,
    },
    // ── D2C fields (additive — existing rental orders default to [] / null) ──
    /** Reference to the Checkout record that generated this Order */
    checkoutId: {
      type: String,
      default: null,
      trim: true,
    },
    /** Individual product line items for direct-sale orders */
    lineItems: {
      type: [
        {
          // ── Stable identifier for return/refund references ──────────
          // Deterministic: sha1(productId + ":" + sizeId) first 16 chars.
          // Set by finalizePurchaseCheckout and never updated.
          lineItemId:      { type: String, trim: true },
          productId:       { type: String, trim: true },
          productName:     { type: String, trim: true },
          collection:      { type: String, trim: true },
          sizeId:          { type: String, trim: true },
          qty:             { type: Number, min: 1 },
          unitPriceRupees: { type: Number },
          lineTotalRupees: { type: Number },
          unitTaxableRupees:  { type: Number, default: null },
          lineTaxRupees:      { type: Number, default: 0 },
          lineGstRatePercent: { type: Number, default: 5 },
          hsnCode:            { type: String, default: "6302" },
          _id:             false,
        },
      ],
      default: [],
    },
    /** Subtotal before discounts (D2C) */
    subtotalRupees: { type: Number, default: null },
    /** Shipping charge in rupees (0 = free) */
    shippingRupees: { type: Number, default: 0 },
    // GST breakdown snapshot (immutable after order creation)
    taxableAmountRupees: { type: Number, default: null },
    gstRupees:     { type: Number, default: 0 },
    cgstRupees:    { type: Number, default: 0 },
    sgstRupees:    { type: Number, default: 0 },
    igstRupees:    { type: Number, default: 0 },
    gstRatePercent: { type: Number, default: 0 },
    taxType:       { type: String, enum: ["IGST", "CGST_SGST"], default: null },
    buyerState:    { type: String, trim: true, default: null },
    supplierGSTIN: { type: String, default: "09AAMCC7044F1ZI" },
    supplierState: { type: String, default: "Uttar Pradesh" },
    placeOfSupply: { type: String, trim: true, default: null },
    hsnCode:       { type: String, default: "6302" },
    invoiceDate:   { type: Date, default: null },
    /** Currency — always INR */
    currency: { type: String, default: "INR", enum: ["INR"] },
    // ── Immutable coupon discount allocation snapshot (D2C) ───────────
    // Set once at order creation; never modified.
    // Required for accurate partial-return refund calculations.
    // allocatedDiscountPaise entries sum exactly to round(discount * 100).
    discountAllocation: {
      type: [
        {
          lineItemId:               { type: String, trim: true },
          productId:                { type: String, trim: true },
          sizeId:                   { type: String, trim: true },
          allocatedDiscountRupees:  { type: Number, default: 0 },
          allocatedDiscountPaise:   { type: Number, default: 0 },
          _id: false,
        },
      ],
      default: [],
      immutable: false, // set once; enforced at the application layer
    },
    /** Payment capture status from Razorpay */
    paymentStatus: {
      type: String,
      enum: ["PENDING", "CAPTURED", "AUTHORIZED", "FAILED"],
      default: "PENDING",
    },
    paymentMethod: {
      type: String,
      trim: true,
    },
    // ── Return lifecycle summary (D2C BUY only) ───────────────────────
    // These are denormalized summaries pointing to the canonical records
    // in ReturnRequest, CancellationRequest and PurchaseRefund collections.
    // Fulfilment status (Order.status) remains independent — an order can
    // be DELIVERED while also having an open return request.
    returnSummary: {
      hasActiveRequest:    { type: Boolean, default: false },
      returnRequestId:     { type: mongoose.Schema.Types.ObjectId, ref: "ReturnRequest", default: null },
      // Per-lineItem quantities already in an active or completed return
      returnedQty: {
        type: Map,
        of: Number,
        default: {},
      },
    },
    // ── Cancellation lifecycle summary (D2C BUY only) ─────────────────
    cancellationSummary: {
      hasActiveRequest:       { type: Boolean, default: false },
      cancellationRequestId:  { type: mongoose.Schema.Types.ObjectId, ref: "CancellationRequest", default: null },
      cancelledAt:            { type: Date, default: null },
    },
    // ── Refund lifecycle summary (D2C BUY only) ───────────────────────
    refundSummary: {
      totalRefundedPaise:   { type: Number, default: 0 },  // sum of PROCESSED PurchaseRefunds
      totalReservedPaise:   { type: Number, default: 0 },  // sum of RESERVED PurchaseRefunds
      lastRefundAt:         { type: Date, default: null },
      hasOpenRefund:        { type: Boolean, default: false },
    },
    lastSwapDate: {
      type: Date,
    },
    // ── D2C fulfillment tracking ───────────────────────────────────────
    courierName: {
      type: String,
      trim: true,
      default: null,
    },
    trackingNumber: {
      type: String,
      trim: true,
      default: null,
    },
    trackingUrl: {
      type: String,
      trim: true,
      default: null,
    },
    adminNote: {
      type: String,
      trim: true,
      default: null,
      maxlength: 500,
    },
    swapCount: {
      type: Number,
      default: 0,
    },
    referredByCode: {
      type: String,
      trim: true,
      uppercase: true,
    },
    partnerLinkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartnerLink",
    },
  },
  { timestamps: true }
);

// ── Indexes for return/refund queries ──────────────────────────────────
// Apply via Atlas UI or a migration script — not auto-created in production.
// 1. Fast lookup of a user's BUY orders by delivery timestamp (return window check)
OrderSchema.index(
  { userId: 1, orderType: 1, deliveredAt: 1 },
  { name: "buy_orders_by_delivery", sparse: true }
);
// 2. Return summary denormalization lookup
OrderSchema.index(
  { "returnSummary.returnRequestId": 1 },
  { name: "return_request_ref", sparse: true }
);
// 3. Refund summary: find orders with open refunds
OrderSchema.index(
  { "refundSummary.hasOpenRefund": 1, userId: 1 },
  { name: "open_refunds_by_user", sparse: true }
);

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
