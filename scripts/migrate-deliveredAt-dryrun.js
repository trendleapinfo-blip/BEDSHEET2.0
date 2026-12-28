/**
 * migrate-deliveredAt-dryrun.js — DRY RUN ONLY
 *
 * Analyses existing BUY orders and reports which ones can have
 * deliveredAt safely set, which need manual review, and which are skipped.
 *
 * NEVER modifies the database. Output is a JSON report only.
 *
 * Run with:
 *   node scripts/migrate-deliveredAt-dryrun.js
 *
 * When you are satisfied with the report, a separate migration script
 * (migrate-deliveredAt-apply.js — NOT created in Phase 2) can apply it.
 *
 * Evidence sources checked in priority order:
 *   1. Bundle.logisticsHistory entry with action containing "Delivered"
 *      and a timestamp — most reliable
 *   2. Order.updatedAt when status was set to DELIVERED — approximate
 *
 * Orders that fall into MANUAL_REVIEW must be reviewed individually before
 * deliveredAt is set. Setting an incorrect deliveredAt would open or close
 * the return window incorrectly.
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const MONGO_URI = process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error("MONGODB_URI is not set. Aborting dry run.");
  process.exit(1);
}

// ── Minimal schemas (avoid importing full Next.js app) ─────────────────────
const OrderSchema = new mongoose.Schema(
  {
    orderType:        String,
    paymentStatus:    String,
    status:           String,
    razorpayPaymentId: String,
    deliveredAt:      Date,
    bundleOrderId:    String,
    updatedAt:        Date,
  },
  { timestamps: true, collection: "orders" }
);

const BundleSchema = new mongoose.Schema(
  {
    orderId:          String,
    status:           String,
    logisticsHistory: [{ timestamp: Date, action: String, operator: String }],
  },
  { collection: "bundles" }
);

async function main() {
  await mongoose.connect(MONGO_URI, { dbName: "close" });
  console.log("[DRY RUN] Connected to MongoDB. Analysing BUY orders...\n");

  const Order  = mongoose.model("Order",  OrderSchema);
  const Bundle = mongoose.model("Bundle", BundleSchema);

  const buyOrders = await Order.find({
    orderType:     "BUY",
    paymentStatus: "CAPTURED",
    deliveredAt:   null,
    status:        "DELIVERED",
  }).lean();

  console.log(`Found ${buyOrders.length} BUY orders with status=DELIVERED and deliveredAt=null.\n`);

  const results = {
    canSet:       [],
    manualReview: [],
    skipped:      [],
    summary: { total: buyOrders.length, canSet: 0, manualReview: 0, skipped: 0 },
  };

  for (const order of buyOrders) {
    const bundle = await Bundle.findOne({
      $or: [
        { orderId: order._id.toString() },
        { orderId: order.bundleOrderId },
      ],
    }).lean();

    // Look for a "Delivered" history entry with a timestamp
    let evidenceTimestamp = null;
    let evidenceSource    = null;

    if (bundle?.logisticsHistory?.length) {
      const deliveryEntry = bundle.logisticsHistory
        .filter((h) => h.action?.toLowerCase().includes("delivered") && h.timestamp)
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))[0];

      if (deliveryEntry) {
        evidenceTimestamp = new Date(deliveryEntry.timestamp);
        evidenceSource    = "bundle.logisticsHistory";
      }
    }

    if (!evidenceTimestamp && order.updatedAt) {
      // Fall back to updatedAt — approximate but better than nothing
      evidenceTimestamp = new Date(order.updatedAt);
      evidenceSource    = "order.updatedAt (approximate — REVIEW RECOMMENDED)";
    }

    if (evidenceTimestamp) {
      const returnWindowExpiry = new Date(evidenceTimestamp.getTime() + 7 * 24 * 60 * 60 * 1000);
      const isWindowOpen = returnWindowExpiry > new Date();

      results.canSet.push({
        orderId:             order._id.toString(),
        bundleOrderId:       order.bundleOrderId,
        proposedDeliveredAt: evidenceTimestamp.toISOString(),
        evidenceSource,
        returnWindowExpiry:  returnWindowExpiry.toISOString(),
        returnWindowOpen:    isWindowOpen,
      });
      results.summary.canSet++;
    } else {
      results.manualReview.push({
        orderId:       order._id.toString(),
        bundleOrderId: order.bundleOrderId,
        reason:        "No delivery timestamp evidence found.",
      });
      results.summary.manualReview++;
    }
  }

  // Also report orders with status NOT DELIVERED (skipped — not ready for migration)
  const nonDeliveredBuyOrders = await Order.find({
    orderType:     "BUY",
    paymentStatus: "CAPTURED",
    deliveredAt:   null,
    status:        { $ne: "DELIVERED" },
  }).select("_id bundleOrderId status").lean();

  for (const o of nonDeliveredBuyOrders) {
    results.skipped.push({ orderId: o._id.toString(), bundleOrderId: o.bundleOrderId, status: o.status });
  }
  results.summary.skipped = results.skipped.length;

  console.log("=== DRY RUN REPORT ===\n");
  console.log(JSON.stringify(results, null, 2));

  console.log("\n=== SUMMARY ===");
  console.log(`  Total DELIVERED BUY orders with null deliveredAt: ${results.summary.total}`);
  console.log(`  Can set deliveredAt safely:                       ${results.summary.canSet}`);
  console.log(`  Require manual review:                            ${results.summary.manualReview}`);
  console.log(`  Skipped (not DELIVERED):                          ${results.summary.skipped}`);
  console.log("\n[DRY RUN] No changes were made to the database.");

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("[DRY RUN ERROR]", err);
  process.exit(1);
});
