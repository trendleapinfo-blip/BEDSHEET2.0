import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import {
  processPendingOrderNotifications,
  processPendingReturnNotifications,
} from "@/lib/orderNotifications";

export const runtime = "nodejs";

function isAuthorized(request) {
  const expectedSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer (.+)$/.exec(authorization);
  if (!expectedSecret || !match) return false;

  const supplied = Buffer.from(match[1]);
  const expected = Buffer.from(expectedSecret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function GET(request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Cron authentication is not configured." }, { status: 503 });
  }
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    await dbConnect();

    // Process order confirmation notifications (OrderNotification)
    const orderResults = await processPendingOrderNotifications();

    // Process return/refund/cancellation notifications (ReturnNotification)
    const returnResults = await processPendingReturnNotifications();

    const allResults = [...orderResults, ...returnResults];

    return NextResponse.json({
      success: true,
      processed: allResults.length,
      sent:   allResults.filter((r) => r.status === "SENT").length,
      failed: allResults.filter((r) => r.status === "FAILED").length,
      orderNotifications:  orderResults.length,
      returnNotifications: returnResults.length,
    });
  } catch (error) {
    console.error(
      "[ORDER-NOTIFICATION-CRON] Processing failed:",
      error?.code || error?.name || "UnknownError"
    );
    return NextResponse.json({ error: "Order notifications could not be processed." }, { status: 500 });
  }
}
// export async function POST(request) {
//   if (!isAuthorized(request)) {
//     return NextResponse.json(
//       { error: "Unauthorized" },
//       { status: 401 }
//     );
//   }

  try {
    const email = process.env.BREVO_SENDER_EMAIL?.trim();
    const apiKey = process.env.BREVO_API_KEY?.trim();

    if (!email || !apiKey) {
      return NextResponse.json(
        { error: "Brevo configuration missing" },
        { status: 503 }
      );
    }

    const response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: "ClosetRush", email },
          to: [{ email }],
          subject: "ClosetRush Production Email Test",
          htmlContent: `
            <h1>ClosetRush</h1>
            <p>Vercel production email test successful!</p>
          `,
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    const data = await response.json();

    return NextResponse.json(
      {
        success: response.ok,
        messageId: data.messageId,
        error: data.code,
        message: data.message,
      },
      { status: response.status }
    );
  } catch {
    return NextResponse.json(
      { error: "Brevo connection failed" },
      { status: 500 }
    );
  }
}