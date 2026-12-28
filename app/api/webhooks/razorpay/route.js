/**
 * POST /api/webhooks/razorpay
 *
 * Receives Razorpay webhook events and processes refund lifecycle updates.
 *
 * Security:
 *   · Raw body is read with request.text() BEFORE any JSON.parse so the
 *     HMAC signature is computed over the exact bytes Razorpay signed.
 *   · Signature is verified with crypto.timingSafeEqual against the
 *     X-Razorpay-Signature header using RAZORPAY_WEBHOOK_SECRET.
 *   · 200 is returned quickly for all verified events, even unhandled ones,
 *     to prevent Razorpay retrying events we deliberately ignore.
 *
 * Idempotency:
 *   · Every write uses a conditional filter on the current status.
 *     If the same event arrives twice, the second findOneAndUpdate finds
 *     the record already in the target state and skips silently.
 *   · razorpayRefundId has a unique sparse index — storing the same ID twice
 *     would throw a duplicate-key error, caught and treated as already-processed.
 *
 * Handled events:
 *   refund.processed  → PROCESSING → PROCESSED (actualRefundedPaise set, reservation released)
 *   refund.failed     → PROCESSING → FAILED    (reservation released)
 *
 * Unhandled events are acknowledged with 200 and ignored.
 *
 * This webhook does NOT touch rental Refund records (separate model/flow).
 */
import Checkout from "@/models/Checkout";
import { NextResponse } from "next/server";
import crypto           from "crypto";
import dbConnect        from "@/lib/db";
import PurchaseRefund   from "@/models/PurchaseRefund";
import Order            from "@/models/Order";
import {
  enqueueRefundProcessed,
  enqueueRefundFailed,
} from "@/lib/orderNotifications";

// ── Signature verification ───────────────────────────────────────────────────
function verifyWebhookSignature(rawBody, signature, secret) {
  if (typeof signature !== "string" || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const supplied  = Buffer.from(signature, "hex");
  const computed  = Buffer.from(expected, "hex");
  if (supplied.length !== computed.length) return false;
  return crypto.timingSafeEqual(supplied, computed);
}

function historyEntry(status, note = null) {
  return { status, timestamp: new Date(), actorId: "webhook", actorRole: "system", note };
}

export async function POST(request) {
  // ── 1. Read raw body BEFORE any parse (required for HMAC) ────────────────
  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: "Could not read request body." }, { status: 400 });
  }

  // ── 2. Verify signature ────────────────────────────────────────────────────
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[WEBHOOK] RAZORPAY_WEBHOOK_SECRET is not configured.");
    return NextResponse.json({ error: "Webhook secret not configured." }, { status: 500 });
  }

  const signature = request.headers.get("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
    console.warn("[WEBHOOK] Signature verification failed.");
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  // ── 3. Parse payload ───────────────────────────────────────────────────────
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = payload?.event;
  const entity    = payload?.payload?.refund?.entity;

  // Handle authorised and captured D2C payments.
if (
  ["payment.authorized", "payment.captured"].includes(eventType)
) {
  const payment = payload?.payload?.payment?.entity;

  if (!payment?.order_id || !payment?.id) {
    return NextResponse.json({
      received: true,
      action: "ignored",
    });
  }

  try {
    await dbConnect();

    await Checkout.updateOne(
      {
        razorpayOrderId: payment.order_id,
        status: {
          $in: ["AWAITING", "FAILED", "EXPIRED"],
        },
      },
      {
        $set: {
          status: "RECONCILIATION_REQUIRED",
          processingAt: null,
        },
        $unset: {
          expiresAt: 1,
        },
      }
    );

    return NextResponse.json({
      received: true,
      action: "PAYMENT_RECORDED_FOR_RECOVERY",
    });
  } catch (error) {
    console.error("[PAYMENT-WEBHOOK]", error);

    return NextResponse.json(
      { error: "Payment reconciliation failed." },
      { status: 500 }
    );
  }
}

  // ── 4. Acknowledge unhandled events immediately ────────────────────────────
  if (!["refund.processed", "refund.failed"].includes(eventType)) {
    return NextResponse.json({ received: true, event: eventType, action: "ignored" });
  }

  if (!entity?.id) {
    console.warn("[WEBHOOK] Missing refund entity in payload for event:", eventType);
    return NextResponse.json({ received: true, event: eventType, action: "ignored — missing entity" });
  }

  const razorpayRefundId = entity.id;
  const razorpayPaymentId = entity.payment_id;

  await dbConnect();

  // ── 5. Find the matching PurchaseRefund by razorpayRefundId ───────────────
  // If this is a new refund.processed we haven't seen, also try to match by
  // payment ID + PROCESSING status (covers the case where the webhook arrives
  // before we stored the razorpayRefundId — race between POST response and webhook).
  let refund = await PurchaseRefund.findOne({ razorpayRefundId }).lean();

  if (!refund && razorpayPaymentId) {
    refund = await PurchaseRefund.findOne({
      razorpayPaymentId,
      status: { $in: ["INITIATING", "PROCESSING", "RECONCILIATION_REQUIRED"] },
    }).lean();
  }

  if (!refund) {
    // Could be a refund from the old rental system or an unrecognised refund.
    // Acknowledge without error so Razorpay doesn't keep retrying.
    console.warn("[WEBHOOK] No PurchaseRefund matched for refund ID:", razorpayRefundId);
    return NextResponse.json({ received: true, event: eventType, action: "no matching record" });
  }

  // ── 6. Idempotency: already in terminal state ─────────────────────────────
  if (refund.status === "PROCESSED" || refund.status === "FAILED") {
    return NextResponse.json({ received: true, event: eventType, action: "already terminal" });
  }

  // ── 7. Handle refund.processed ────────────────────────────────────────────
  if (eventType === "refund.processed") {
    const actualAmountPaise = Number(entity.amount);
    if (!Number.isInteger(actualAmountPaise) || actualAmountPaise <= 0) {
      console.error("[WEBHOOK] refund.processed has invalid amount:", entity.amount);
      return NextResponse.json({ received: true, event: eventType, action: "invalid amount — skipped" });
    }

    try {
      // Atomic: only update if still in PROCESSING (or RECONCILIATION_REQUIRED or INITIATING)
      const updated = await PurchaseRefund.findOneAndUpdate(
        {
          _id:    refund._id,
          status: { $in: ["INITIATING", "PROCESSING", "RECONCILIATION_REQUIRED"] },
        },
        {
          $set: {
            status:               "PROCESSED",
            razorpayRefundId,     // ensure it's stored even if the initiate response raced
            actualRefundedPaise:  actualAmountPaise,
            reservedAmountPaise:  0,  // release reservation
          },
          $push: {
            statusHistory: historyEntry("PROCESSED",
              `Confirmed by webhook. Razorpay refund ${razorpayRefundId}, amount ${actualAmountPaise} paise.`),
          },
        },
        { new: true }
      );

      if (updated) {
        // Update Order.refundSummary atomically
        await Order.updateOne(
          { _id: refund.orderId },
          {
            $inc: {
              "refundSummary.totalRefundedPaise":  actualAmountPaise,
              "refundSummary.totalReservedPaise": -(refund.reservedAmountPaise || 0),
            },
            $set: {
              "refundSummary.lastRefundAt": new Date(),
              "refundSummary.hasOpenRefund": false,
            },
          }
        );
        // Notify customer only after DB write confirms PROCESSED
        enqueueRefundProcessed(refund.orderId, updated.refundRef)
          .catch((e) => console.error("[WEBHOOK] enqueueRefundProcessed:", e));
        console.log(`[WEBHOOK] refund.processed: ${razorpayRefundId} → PROCESSED (${actualAmountPaise} paise)`);
      }
    } catch (err) {
      // Duplicate key on razorpayRefundId = already processed — safe to ignore.
      if (err?.code === 11000) {
        return NextResponse.json({ received: true, event: eventType, action: "duplicate — already processed" });
      }
      console.error("[WEBHOOK] Failed to mark PROCESSED:", err);
      // Return 500 so Razorpay retries — we have not confirmed receipt.
      return NextResponse.json({ error: "Internal error updating refund." }, { status: 500 });
    }

    return NextResponse.json({ received: true, event: eventType, action: "PROCESSED" });
  }

  // ── 8. Handle refund.failed ───────────────────────────────────────────────
  if (eventType === "refund.failed") {
    const failureReason = entity?.description || "Razorpay reported refund.failed";

    try {
      const updated = await PurchaseRefund.findOneAndUpdate(
        {
          _id:    refund._id,
          status: { $in: ["INITIATING", "PROCESSING", "RECONCILIATION_REQUIRED"] },
        },
        {
          $set: {
            status:              "FAILED",
            razorpayRefundId,
            failureReason,
            reservedAmountPaise: 0,  // release reservation
          },
          $push: {
            statusHistory: historyEntry("FAILED",
              `refund.failed webhook: ${failureReason}. Razorpay refund ${razorpayRefundId}.`),
          },
        },
        { new: true }
      );

      if (updated) {
        // Release the reservation in Order.refundSummary
        await Order.updateOne(
          { _id: refund.orderId },
          {
            $inc: { "refundSummary.totalReservedPaise": -(refund.reservedAmountPaise || 0) },
            $set: { "refundSummary.hasOpenRefund": false },
          }
        );
        // Notify customer only after DB write confirms FAILED
        enqueueRefundFailed(refund.orderId, updated.refundRef)
          .catch((e) => console.error("[WEBHOOK] enqueueRefundFailed:", e));
        console.log(`[WEBHOOK] refund.failed: ${razorpayRefundId} → FAILED`);
      }
    } catch (err) {
      console.error("[WEBHOOK] Failed to mark FAILED:", err);
      return NextResponse.json({ error: "Internal error updating refund." }, { status: 500 });
    }

    return NextResponse.json({ received: true, event: eventType, action: "FAILED" });
  }

  // Should not reach here
  return NextResponse.json({ received: true });
}
