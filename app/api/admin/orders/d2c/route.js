/**
 * GET  /api/admin/orders/d2c  — List all D2C (BUY) orders with filters.
 * PUT  /api/admin/orders/d2c  — Update fulfillment status, tracking, courier.
 *
 * Valid fulfillment status transitions (forward only):
 *   PENDING → PROCESSING → PACKED → DISPATCHED → OUT_FOR_DELIVERY → DELIVERED
 *
 * Setting status to DISPATCHED sets dispatchedAt (once).
 * Setting status to DELIVERED sets deliveredAt (once) and transitions Order.status to DELIVERED.
 * Setting status to CANCELLED transitions Order.status to CANCELLED (admin only).
 *
 * Admin only. Customers cannot update fulfillment status.
 */
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import Order from "@/models/Order";
import { verifyAdmin } from "@/lib/adminAuth";

const PAGE_SIZE = 25;

const VALID_DISPATCH_STATUSES = [
  "PENDING",
  "PROCESSING",
  "PACKED",
  "DISPATCHED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const STATUS_ORDER = Object.fromEntries(
  VALID_DISPATCH_STATUSES.map((s, i) => [s, i])
);

export async function GET(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    await dbConnect();
    const { searchParams } = new URL(request.url);
    const page           = Math.max(1, Number(searchParams.get("page") || 1));
    const dispatchStatus = searchParams.get("dispatchStatus") || "";
    const paymentStatus  = searchParams.get("paymentStatus") || "";
    const search         = searchParams.get("search") || "";

    const filter = { orderType: "BUY" };
    if (dispatchStatus) filter.dispatchStatus = dispatchStatus;
    if (paymentStatus)  filter.paymentStatus  = paymentStatus;
    if (search) {
      filter.$or = [
        { bundleOrderId: { $regex: search, $options: "i" } },
        { userName:      { $regex: search, $options: "i" } },
        { email:         { $regex: search, $options: "i" } },
        { phone:         { $regex: search, $options: "i" } },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .select("-discountAllocation")
        .lean(),
      Order.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      orders,
      page,
      totalPages: Math.ceil(total / PAGE_SIZE),
      total,
    });
  } catch (err) {
    console.error("[GET /api/admin/orders/d2c]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    await dbConnect();

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const { orderId, dispatchStatus, courierName, trackingNumber, trackingUrl, adminNote } = body;

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required." }, { status: 400 });
    }

    const order = await Order.findOne({
      $or: [
        mongoose.isValidObjectId(orderId) ? { _id: orderId } : null,
        { bundleOrderId: orderId },
      ].filter(Boolean),
      orderType: "BUY",
    }).lean();

    if (!order) {
      return NextResponse.json({ error: "D2C order not found." }, { status: 404 });
    }

    const update = { $set: {} };

    // ── Fulfillment status transition ──────────────────────────────────
    if (dispatchStatus) {
      if (!VALID_DISPATCH_STATUSES.includes(dispatchStatus)) {
        return NextResponse.json(
          { error: `Invalid dispatchStatus. Must be one of: ${VALID_DISPATCH_STATUSES.join(", ")}` },
          { status: 400 }
        );
      }

      const currentIdx = STATUS_ORDER[order.dispatchStatus] ?? -1;
      const newIdx = STATUS_ORDER[dispatchStatus];

      // Allow moving forward only (or staying at same status = no-op)
      if (newIdx < currentIdx) {
        return NextResponse.json(
          {
            error: `Cannot transition from ${order.dispatchStatus} back to ${dispatchStatus}. Fulfillment status moves forward only.`,
            code: "INVALID_TRANSITION",
          },
          { status: 409 }
        );
      }

      update.$set.dispatchStatus = dispatchStatus;

      // Set dispatchedAt once on first DISPATCHED transition
      if (dispatchStatus === "DISPATCHED" && !order.dispatchedAt) {
        update.$set.dispatchedAt = new Date();
      }

      // Set deliveredAt once and update Order.status on DELIVERED
      if (dispatchStatus === "DELIVERED") {
        if (!order.deliveredAt) {
          update.$set.deliveredAt = new Date();
        }
        update.$set.status = "DELIVERED";
      }

      // OUT_FOR_DELIVERY — ensure dispatchedAt is set if not already
      if (dispatchStatus === "OUT_FOR_DELIVERY" && !order.dispatchedAt) {
        update.$set.dispatchedAt = new Date();
      }
    }

    // ── Tracking info (can be set at any point) ────────────────────────
    if (courierName  !== undefined) update.$set.courierName  = courierName;
    if (trackingNumber !== undefined) update.$set.trackingNumber = trackingNumber;
    if (trackingUrl  !== undefined) update.$set.trackingUrl  = trackingUrl;
    if (adminNote    !== undefined) update.$set.adminNote    = adminNote;

    if (Object.keys(update.$set).length === 0) {
      return NextResponse.json({ error: "No update fields provided." }, { status: 400 });
    }

    const updated = await Order.findByIdAndUpdate(order._id, update, { new: true }).lean();

    return NextResponse.json({ success: true, order: updated });
  } catch (err) {
    console.error("[PUT /api/admin/orders/d2c]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
