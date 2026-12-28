/**
 * POST /api/admin/orders/d2c/correct
 *
 * Corrects specific BUY orders that the admin has manually verified
 * were never shipped but show dispatchStatus "DISPATCHED" due to the
 * old schema default.
 *
 * The admin must:
 *   1. Explicitly supply the bundleOrderId(s) they want to correct.
 *   2. Set confirmed: true to acknowledge the orders were never shipped.
 *
 * Without both, only a dry-run preview is returned (no writes).
 *
 * Each supplied ID is verified to be:
 *   - orderType === "BUY"
 *   - dispatchStatus === "DISPATCHED"
 *   - dispatchedAt === null  (never actually dispatched via admin panel)
 *   - deliveredAt  === null
 *   - status not in ["DELIVERED", "CANCELLED"]
 *
 * Any ID that fails these checks is excluded from the correction and
 * listed in the response as "skipped" with a reason.
 *
 * Admin only. Writes only when confirmed: true and at least one ID passes.
 */
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Order from "@/models/Order";
import { verifyAdmin } from "@/lib/adminAuth";

export async function POST(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    let body;
    try { body = await request.json(); }
    catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

    const { orderIds, confirmed } = body ?? {};

    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return NextResponse.json({
        error: "Provide an orderIds array of bundleOrderId strings to correct.",
      }, { status: 400 });
    }

    if (orderIds.length > 50) {
      return NextResponse.json({ error: "Maximum 50 order IDs per request." }, { status: 400 });
    }

    await dbConnect();

    // Load all supplied orders
    const orders = await Order.find({
      bundleOrderId: { $in: orderIds },
    })
      .select("_id bundleOrderId orderType dispatchStatus dispatchedAt deliveredAt status paymentStatus createdAt")
      .lean();

    const found = new Set(orders.map((o) => o.bundleOrderId));
    const eligible = [];
    const skipped = [];

    for (const reqId of orderIds) {
      if (!found.has(reqId)) {
        skipped.push({ bundleOrderId: reqId, reason: "Order not found." });
        continue;
      }
      const o = orders.find((x) => x.bundleOrderId === reqId);
      if (o.orderType !== "BUY") {
        skipped.push({ bundleOrderId: reqId, reason: "Not a BUY order — rental orders are not corrected." });
        continue;
      }
      if (o.dispatchStatus !== "DISPATCHED") {
        skipped.push({ bundleOrderId: reqId, reason: `dispatchStatus is "${o.dispatchStatus}", not DISPATCHED.` });
        continue;
      }
      if (o.dispatchedAt) {
        skipped.push({ bundleOrderId: reqId, reason: "dispatchedAt is set — this order was actually dispatched." });
        continue;
      }
      if (o.deliveredAt) {
        skipped.push({ bundleOrderId: reqId, reason: "deliveredAt is set — this order was actually delivered." });
        continue;
      }
      if (["DELIVERED", "CANCELLED"].includes(o.status)) {
        skipped.push({ bundleOrderId: reqId, reason: `Order status is "${o.status}" — cannot correct.` });
        continue;
      }
      eligible.push(o);
    }

    // Dry-run: return preview without writing
    if (!confirmed) {
      return NextResponse.json({
        dryRun: true,
        eligible: eligible.map((o) => ({
          bundleOrderId: o.bundleOrderId,
          createdAt: o.createdAt,
          paymentStatus: o.paymentStatus,
        })),
        skipped,
        message: eligible.length > 0
          ? `${eligible.length} order(s) eligible for correction. Resubmit with confirmed: true to apply.`
          : "No eligible orders found for the supplied IDs.",
      });
    }

    if (eligible.length === 0) {
      return NextResponse.json({
        success: true,
        corrected: 0,
        skipped,
        message: "No eligible orders to correct.",
      });
    }

    const ids = eligible.map((o) => o._id);
    const result = await Order.updateMany(
      {
        _id: { $in: ids },
        // Re-verify guards atomically
        orderType: "BUY",
        dispatchStatus: "DISPATCHED",
        dispatchedAt: null,
        deliveredAt: null,
        status: { $nin: ["DELIVERED", "CANCELLED"] },
      },
      { $set: { dispatchStatus: "PENDING" } }
    );

    console.info(
      `[D2C-CORRECT] Admin ${admin._id} corrected ${result.modifiedCount} orders: ` +
      eligible.map((o) => o.bundleOrderId).join(", ")
    );

    return NextResponse.json({
      success: true,
      corrected: result.modifiedCount,
      orders: eligible.map((o) => ({
        bundleOrderId: o.bundleOrderId,
        createdAt: o.createdAt,
        paymentStatus: o.paymentStatus,
      })),
      skipped,
      message: `${result.modifiedCount} order(s) corrected from DISPATCHED → PENDING.`,
    });
  } catch (err) {
    console.error("[POST /api/admin/orders/d2c/correct]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
