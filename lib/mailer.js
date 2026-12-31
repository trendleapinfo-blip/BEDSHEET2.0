import nodemailer from "nodemailer";

/**
 * SMTP Transporter
 *
 * Security changes from original:
 *   - Removed hardcoded SMTP_USER and SMTP_PASS fallback values.
 *   - Removed tls.rejectUnauthorized: false (re-enables certificate verification).
 *   - Transporter is created lazily so a missing config does not crash the
 *     entire module on import â€” it only fails when actually trying to send.
 *
 * Required environment variables (see .env.example):
 *   SMTP_USER   â€” Gmail address used as the sender
 *   SMTP_PASS   â€” Gmail App Password (not your account password)
 *   SMTP_FROM   â€” Display address in the From header
 */

function createTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    console.warn(
      "[MAILER] SMTP_USER or SMTP_PASS environment variable is not set. " +
      "Email sending is disabled until these are configured."
    );
    return null;
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    // TLS certificate verification is intentionally left at the secure default.
    // Do NOT add tls: { rejectUnauthorized: false } â€” that disables MITM protection.
  });
}

// Lazy singleton â€” created once on first use
let _transporter = null;
function getTransporter() {
  if (!_transporter) {
    _transporter = createTransporter();
  }
  return _transporter;
}

const fromEmail = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@closetrush.in";

function getRequiredTransporter() {
  const transporter = getTransporter();
  if (!transporter) {
    const error = new Error("SMTP configuration is required for order notifications.");
    error.code = "SMTP_CONFIG_MISSING";
    throw error;
  }
  return transporter;
}

function escapeEmailHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatOrderCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);
}

function formatOrderDate(value) {
  const date = value ? new Date(value) : new Date();
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function collectionName(value) {
  if (value === "anime") return "The Anime Edit";
  if (value === "classic") return "The Classic Edit";
  return value || "";
}

function formatOrderSize(value) {
  return String(value || "—")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function orderItemRows(order) {
  return (order.lineItems || []).map((item) => {
    const productName = escapeEmailHtml(item.productName || "Product");
    const collection = collectionName(item.collection);
    const qty = Number(item.qty) || 0;
    const size = escapeEmailHtml(formatOrderSize(item.sizeId));
    const unitPrice = formatOrderCurrency(item.unitPriceRupees);
    const lineTotal = formatOrderCurrency(item.lineTotalRupees);
    const collectionLine = collection
      ? `<br><span style="color:#63736c;font-size:12px;">${escapeEmailHtml(collection)}</span>`
      : "";
    return {
      html: `<tr>
        <td style="padding:14px 8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:14px;line-height:1.5;">
          <strong>${productName}</strong>${collectionLine}
        </td>
        <td style="padding:14px 8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:13px;">${size}</td>
        <td align="center" style="padding:14px 8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:13px;">${qty}</td>
        <td align="right" style="padding:14px 8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:13px;white-space:nowrap;">
          ${unitPrice}<br><span style="color:#63736c;font-size:12px;">${lineTotal} total</span>
        </td>
      </tr>`,
      text: `- ${item.productName || "Product"}${collection ? ` (${collection})` : ""}; size ${formatOrderSize(item.sizeId)}; quantity ${qty}; ${unitPrice} each; line total ${lineTotal}`,
    };
  });
}

function orderTotalsRows(order) {
  const subtotal = order.subtotalRupees ?? order.invoice?.subtotal ?? 0;
  const discount = Number(order.discount ?? order.discountRupees ?? 0);
  const taxable = Number(order.taxableAmountRupees ?? order.invoice?.taxableAmount ?? Math.max(0, subtotal - discount));
  const shipping = Number(order.shippingRupees ?? 0);
  const gst = Number(order.gstRupees ?? order.gst ?? 0);
  const cgst = Number(order.cgstRupees ?? 0);
  const sgst = Number(order.sgstRupees ?? 0);
  const igst = Number(order.igstRupees ?? 0);
  const taxType = order.taxType ?? (igst > 0 ? "IGST" : cgst > 0 ? "CGST_SGST" : "IGST");
  const gstin = order.supplierGSTIN ?? "09AAMCC7044F1ZI";

  const rows = [
    `<tr><td style="padding:7px 0;color:#53635c;">Subtotal</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(subtotal)}</td></tr>`,
  ];
  if (discount > 0) {
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">Discount</td><td align="right" style="padding:7px 0;color:#233d35;">−${formatOrderCurrency(discount)}</td></tr>`);
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">Taxable amount</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(taxable)}</td></tr>`);
  }

  if (taxType === "CGST_SGST" && cgst > 0) {
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">CGST (2.5%)</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(cgst)}</td></tr>`);
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">SGST (2.5%)</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(sgst)}</td></tr>`);
  } else if (gst > 0) {
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">IGST (5%)</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(igst || gst)}</td></tr>`);
  }

  if (shipping > 0) {
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">Shipping</td><td align="right" style="padding:7px 0;color:#191919;">${formatOrderCurrency(shipping)}</td></tr>`);
  } else {
    rows.push(`<tr><td style="padding:7px 0;color:#53635c;">Shipping</td><td align="right" style="padding:7px 0;color:#191919;">Free</td></tr>`);
  }

  if (gstin) {
    rows.push(`<tr><td style="padding:4px 0;color:#8fa28a;font-size:11px;" colspan="2">Supplier GSTIN: ${escapeEmailHtml(gstin)} · HSN: 6302</td></tr>`);
  }
  return rows;
}

function orderEmailLayout(content) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>ClosetRush Order</title></head>
<body style="margin:0;padding:0;background:#F8F7F2;font-family:Arial,Helvetica,sans-serif;color:#191919;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F7F2;padding:24px 10px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e5e9e3;">
        <tr><td style="background:#233D35;padding:26px 30px;text-align:center;">
          <div style="color:#F8F7F2;font-family:Georgia,serif;font-size:22px;font-weight:bold;letter-spacing:3px;">CLOSETRUSH</div>
          <div style="margin-top:7px;color:#B8C9B2;font-size:11px;letter-spacing:1px;">it's not my problem anymore</div>
        </td></tr>
        ${content}
        <tr><td style="background:#233D35;padding:20px 24px;text-align:center;color:#F8F7F2;font-size:11px;line-height:1.6;">
          ClosetRush · <a href="https://closetrush.in" style="color:#F5E6A3;text-decoration:underline;">closetrush.in</a><br>
          ${escapeEmailHtml(new Date().getFullYear())} ClosetRush. All rights reserved.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildD2COrderConfirmationEmail(order, links) {
  const orderId = escapeEmailHtml(order.bundleOrderId);
  const customerName = escapeEmailHtml(order.userName || "there");
  const orderDate = formatOrderDate(order.createdAt || order.startDate);
  const invoiceNumber = escapeEmailHtml(order.invoiceNumber || order.invoice?.number || "—");
  const paymentStatus = escapeEmailHtml(order.paymentStatus || "CAPTURED");
  const paymentMethod = order.paymentMethod
    ? `<tr><td style="padding:7px 0;color:#53635c;">Payment method</td><td align="right" style="padding:7px 0;color:#191919;">${escapeEmailHtml(order.paymentMethod)}</td></tr>`
    : "";
  const itemRows = orderItemRows(order);
  const totalItems = (order.lineItems || []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const total = formatOrderCurrency(order.totalAmount ?? order.finalPrice);
  const rows = orderTotalsRows(order).join("");
  const safeOrderUrl = escapeEmailHtml(links.orderUrl);
  const safeInvoiceUrl = escapeEmailHtml(links.invoiceUrl);
  const content = `<tr><td style="padding:32px 28px 12px;">
    <p style="margin:0 0 8px;color:#D94B40;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Payment received</p>
    <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:25px;line-height:1.3;">Order confirmed</h1>
    <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${customerName}, your order is confirmed. Thank you for choosing ClosetRush.</p>
  </td></tr>
  <tr><td style="padding:16px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;">
      <tr><td style="padding:12px;color:#53635c;font-size:12px;">Order ID</td><td align="right" style="padding:12px;color:#191919;font-size:12px;font-weight:bold;">${orderId}</td></tr>
      <tr><td style="padding:0 12px 12px;color:#53635c;font-size:12px;">Order date</td><td align="right" style="padding:0 12px 12px;color:#191919;font-size:12px;">${escapeEmailHtml(orderDate)}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:8px 28px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <thead><tr style="background:#233D35;color:#F8F7F2;text-align:left;">
        <th style="padding:10px 8px;font-size:11px;">Product</th><th style="padding:10px 8px;font-size:11px;">Size</th>
        <th align="center" style="padding:10px 8px;font-size:11px;">Qty</th><th align="right" style="padding:10px 8px;font-size:11px;">Price</th>
      </tr></thead>
      <tbody>${itemRows.map((item) => item.html).join("")}</tbody>
    </table>
    <p style="margin:10px 0 0;color:#53635c;font-size:12px;">${totalItems} item${totalItems === 1 ? "" : "s"}</p>
  </td></tr>
  <tr><td style="padding:0 28px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      ${rows}
      ${paymentMethod}
      <tr><td style="padding:13px 0 0;border-top:1px solid #B8C9B2;color:#233D35;font-size:15px;font-weight:bold;">Total paid</td><td align="right" style="padding:13px 0 0;border-top:1px solid #B8C9B2;color:#233D35;font-size:17px;font-weight:bold;">${total}</td></tr>
      <tr><td style="padding:7px 0;color:#53635c;">Payment status</td><td align="right" style="padding:7px 0;color:#233D35;font-weight:bold;">${paymentStatus}</td></tr>
      <tr><td style="padding:7px 0;color:#53635c;">Invoice</td><td align="right" style="padding:7px 0;color:#191919;">${invoiceNumber}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:0 28px 20px;">
    <p style="margin:0 0 6px;color:#233D35;font-size:12px;font-weight:bold;">Delivery address</p>
    <p style="margin:0;color:#39443f;font-size:13px;line-height:1.6;white-space:pre-line;">${escapeEmailHtml(order.deliveryAddress || "—")}</p>
  </td></tr>
  <tr><td align="center" style="padding:8px 28px 26px;">
    <a href="${safeOrderUrl}" style="display:inline-block;margin:5px;padding:13px 18px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">View Order</a>
    <a href="${safeInvoiceUrl}" style="display:inline-block;margin:5px;padding:13px 18px;background:#F5E6A3;color:#191919;font-size:13px;font-weight:bold;text-decoration:none;">Download Invoice</a>
    <p style="margin:8px 0 0;color:#53635c;font-size:11px;">Sign in to your ClosetRush account to download the invoice.</p>
  </td></tr>
  <tr><td style="padding:0 28px 28px;text-align:center;color:#53635c;font-size:12px;line-height:1.6;">
    Need help? Contact <a href="mailto:contact@closetrush.in" style="color:#233D35;font-weight:bold;">contact@closetrush.in</a>.
  </td></tr>`;

  const text = [
    "ClosetRush — it's not my problem anymore",
    "Order confirmed",
    `Hi ${order.userName || "there"}, your order is confirmed.`,
    `Order ID: ${order.bundleOrderId}`,
    `Order date: ${orderDate}`,
    ...itemRows.map((item) => item.text),
    `Subtotal: ${formatOrderCurrency(order.subtotalRupees ?? order.invoice?.subtotal ?? 0)}`,
    `Discount: ${formatOrderCurrency(order.discount)}`,
    `Shipping: ${formatOrderCurrency(order.shippingRupees)}`,
    ...(order.gstRupees > 0 ? [
      order.taxType === "CGST_SGST"
        ? `CGST (2.5%): ${formatOrderCurrency(order.cgstRupees)}`
        : `IGST (5%): ${formatOrderCurrency(order.igstRupees || order.gstRupees)}`,
      ...(order.taxType === "CGST_SGST" ? [`SGST (2.5%): ${formatOrderCurrency(order.sgstRupees)}`] : []),
    ] : [`Tax: ${formatOrderCurrency(order.gst || 0)}`]),
    `Total paid: ${total}`,
    `Payment status: ${order.paymentStatus || "CAPTURED"}`,
    ...(order.paymentMethod ? [`Payment method: ${order.paymentMethod}`] : []),
    `Invoice: ${order.invoiceNumber || order.invoice?.number || "—"}`,
    `Delivery address: ${order.deliveryAddress || "—"}`,
    `View order: ${links.orderUrl}`,
    `Download invoice (sign in required): ${links.invoiceUrl}`,
    "Support: contact@closetrush.in",
  ].join("\n");
  return {
    subject: `Order Confirmed #${order.bundleOrderId} — ClosetRush`,
    html: orderEmailLayout(content),
    text,
  };
}

export function buildNewOrderEmailToAdmin(order, manageOrderUrl) {
  const orderId = escapeEmailHtml(order.bundleOrderId);
  const customerName = escapeEmailHtml(order.userName || "—");
  const customerEmail = escapeEmailHtml(order.email || "—");
  const customerPhone = escapeEmailHtml(order.phone || "—");
  const address = escapeEmailHtml(order.deliveryAddress || "—");
  const invoiceNumber = escapeEmailHtml(order.invoiceNumber || order.invoice?.number || "—");
  const paymentId = escapeEmailHtml(order.razorpayPaymentId || "—");
  const paymentStatus = escapeEmailHtml(order.paymentStatus || "CAPTURED");
  const orderDate = formatOrderDate(order.createdAt || order.startDate);
  const itemRows = orderItemRows(order);
  const totalItems = (order.lineItems || []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const total = formatOrderCurrency(order.totalAmount ?? order.finalPrice);
  const content = `<tr><td style="padding:30px 28px 16px;">
    <p style="margin:0 0 8px;color:#D94B40;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">New paid order</p>
    <h1 style="margin:0;color:#233D35;font-family:Georgia,serif;font-size:24px;">Order ${orderId}</h1>
    <p style="margin:10px 0 0;color:#53635c;font-size:13px;">${escapeEmailHtml(orderDate)}</p>
  </td></tr>
  <tr><td style="padding:8px 28px 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#53635c;font-size:12px;">Customer</td><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:12px;">${customerName}</td></tr>
      <tr><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#53635c;font-size:12px;">Email</td><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:12px;">${customerEmail}</td></tr>
      <tr><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#53635c;font-size:12px;">Phone</td><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:12px;">${customerPhone}</td></tr>
      <tr><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#53635c;font-size:12px;">Delivery address</td><td style="padding:8px;border-bottom:1px solid #e5e9e3;color:#191919;font-size:12px;line-height:1.5;">${address}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:0 28px 20px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <thead><tr style="background:#233D35;color:#F8F7F2;text-align:left;">
        <th style="padding:10px 8px;font-size:11px;">Product</th><th style="padding:10px 8px;font-size:11px;">Size</th>
        <th align="center" style="padding:10px 8px;font-size:11px;">Qty</th><th align="right" style="padding:10px 8px;font-size:11px;">Unit price</th>
      </tr></thead>
      <tbody>${itemRows.map((item) => item.html).join("")}</tbody>
    </table>
    <p style="margin:10px 0 0;color:#53635c;font-size:12px;">${totalItems} item${totalItems === 1 ? "" : "s"}</p>
  </td></tr>
  <tr><td style="padding:0 28px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="padding:7px 0;color:#53635c;">Payment status</td><td align="right" style="padding:7px 0;color:#233D35;font-weight:bold;">${paymentStatus}</td></tr>
      <tr><td style="padding:7px 0;color:#53635c;">Invoice</td><td align="right" style="padding:7px 0;color:#191919;">${invoiceNumber}</td></tr>
      <tr><td style="padding:7px 0;color:#53635c;">Razorpay payment reference</td><td align="right" style="padding:7px 0;color:#191919;">${paymentId}</td></tr>
      <tr><td style="padding:12px 0 0;border-top:1px solid #B8C9B2;color:#233D35;font-size:15px;font-weight:bold;">Total paid</td><td align="right" style="padding:12px 0 0;border-top:1px solid #B8C9B2;color:#233D35;font-size:17px;font-weight:bold;">${total}</td></tr>
    </table>
  </td></tr>
  <tr><td align="center" style="padding:4px 28px 30px;">
    <a href="${escapeEmailHtml(manageOrderUrl)}" style="display:inline-block;padding:13px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Manage Order</a>
  </td></tr>`;

  const text = [
    "ClosetRush — it's not my problem anymore",
    `New Order #${order.bundleOrderId}`,
    `Order date: ${orderDate}`,
    `Customer: ${order.userName || "—"}`,
    `Email: ${order.email || "—"}`,
    `Phone: ${order.phone || "—"}`,
    `Delivery address: ${order.deliveryAddress || "—"}`,
    ...itemRows.map((item) => item.text),
    `Total items: ${totalItems}`,
    `Total paid: ${total}`,
    `Payment status: ${order.paymentStatus || "CAPTURED"}`,
    `Invoice: ${order.invoiceNumber || order.invoice?.number || "—"}`,
    `Razorpay payment reference: ${order.razorpayPaymentId || "—"}`,
    `Manage order: ${manageOrderUrl}`,
  ].join("\n");
  return {
    subject: `New Order #${order.bundleOrderId} | ${total} — ClosetRush`,
    html: orderEmailLayout(content),
    text,
  };
}

// Brevo API - Order Notifications
async function sendBrevoEmail(to, name, mail) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const sender = process.env.BREVO_SENDER_EMAIL?.trim();

  if (!apiKey || !sender) {
    throw new Error("Brevo configuration missing");
  }

  const recipients = (Array.isArray(to) ? to : [to])
    .flatMap(email => email.split(/[;,]/))
    .map(email => ({ email: email.trim() }))
    .filter(item => item.email);

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name, email: sender },
        to: recipients,
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  const data = await response.json();

  if (!response.ok || !data.messageId) {
    console.error("[BREVO] Failed:", response.status, data.code);
    throw new Error("Brevo email failed");
  }

  return {
    messageId: data.messageId,
    accepted: recipients.map(r => r.email),
    rejected: [],
  };
}

export async function sendD2COrderConfirmationEmail(
  to, order, links
) {
  const mail = buildD2COrderConfirmationEmail(order, links);
  return sendBrevoEmail(to, "ClosetRush", mail);
}

export async function sendNewOrderEmailToAdmin(
  to, order, manageOrderUrl
) {
  const mail = buildNewOrderEmailToAdmin(order, manageOrderUrl);
  return sendBrevoEmail(to, "ClosetRush Notifications", mail);
}

/**
 * Send a plain OTP email
 * @param {string} to  - recipient email
 * @param {string} otp - 6-digit code
 * @param {string} purpose - "reset_password" | "login" | "signup"
 */
export async function sendOtpEmail(to, otp, purpose = "verification") {
  const purposeLabel = {
    reset_password: "Password Reset",
    login: "Login Verification",
    signup: "Email Verification",
  }[purpose] || "Verification";

  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    to,
    subject: `Your ClosetRush ${purposeLabel} Code: ${otp}`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>ClosetRush OTP</title>
</head>
<body style="margin:0;padding:0;background:#F5F0E8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0E8;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e0d5;max-width:520px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:#0F172A;padding:28px 40px;text-align:center;">
              <span style="font-size:22px;font-weight:800;letter-spacing:4px;color:#B2905F;font-family:Georgia,serif;text-transform:uppercase;">
                ClosetRush
              </span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px 40px 28px;">
              <p style="margin:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#B2905F;">
                ${purposeLabel}
              </p>
              <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#1a1a2e;font-family:Georgia,serif;line-height:1.3;">
                Your verification code
              </h1>
              <p style="margin:0 0 28px;font-size:14px;color:#555;line-height:1.6;">
                Use the code below to complete your ${purposeLabel.toLowerCase()}. 
                This code expires in <strong>5 minutes</strong>.
              </p>

              <!-- OTP Box -->
              <div style="background:#F5F0E8;border:2px solid #B2905F;padding:24px;text-align:center;margin-bottom:28px;">
                <span style="font-size:40px;font-weight:900;letter-spacing:12px;color:#0F172A;font-family:'Courier New',monospace;">
                  ${otp}
                </span>
              </div>

              <p style="margin:0 0 8px;font-size:12px;color:#888;line-height:1.6;">
                If you did not request this code, you can safely ignore this email. 
                Your account remains secure.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:none;border-top:1px solid #e5e0d5;margin:0;" />
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#aaa;font-weight:600;">
                Â© ${new Date().getFullYear()} ClosetRush. All rights reserved. â€¢
                <a href="https://closetrush.in" style="color:#B2905F;text-decoration:none;">closetrush.in</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim(),
  };

  const info = await getTransporter()?.sendMail(mailOptions);
  console.log(`[MAILER] OTP email sent successfully to ${to}. Message ID: ${info?.messageId}`);
  return info;
}

/**
 * Send a beautiful HTML order confirmation email to the user
 * @param {string} to  - recipient email
 * @param {object} orderDetails - order information
 */
export async function sendOrderConfirmationEmail(to, orderDetails) {
  const {
    userName,
    bundleOrderId,
    bundleName,
    orderType,
    subscriptionType,
    price,
    securityDeposit,
    gst,
    discount,
    totalPrice,
    deliveryAddress,
    startDate,
    duration
  } = orderDetails;

  const isBuy = orderType === "BUY";

  // Format dates nicely
  const formattedDate = new Date(startDate).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  // Next Bed Sheet Arrival Logic
  let arrivalTitle = "Next Sheet Swap Service";
  let arrivalDescription = "";

  if (isBuy) {
    arrivalTitle = "Estimated Delivery Timeline";
    arrivalDescription = `Your premium vacuum-sealed, thermodynamically sanitized linen set is being prepared at our fulfillment center. It will be dispatched via express courier and will arrive at your address within <strong>3-5 business days</strong>. This is a direct retail purchase.`;
  } else if (subscriptionType === "weekly") {
    arrivalTitle = "Weekly Bedding Swap Schedule";
    arrivalDescription = `Our professional hygiene swap staff will visit your delivery address every <strong>7 days</strong>. On your swap day, our specialist will strip your bed, handle the dirty sheets, and lay down freshly sanitized organic linen.`;
  } else {
    arrivalTitle = "Monthly Fresh Linen Kit";
    arrivalDescription = `Your next fresh linen kit is scheduled for delivery in <strong>30 days</strong>. We will drop off the fresh kit and collect your used linens. Please pack your dirty sheets in your custom ClosetRush laundry bag before our dispatch agent arrives.`;
  }

  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    to,
    subject: `Order Confirmed: ${bundleOrderId} - ClosetRush`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>ClosetRush Order Confirmed</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F0E8;font-family:'Segoe UI',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F0E8;padding:40px 10px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e0d5;max-width:600px;width:100%;box-shadow:0 4px 12px rgba(0,0,0,0.03);">

          <!-- Brand Header -->
          <tr>
            <td style="background-color:#0F172A;padding:32px 40px;text-align:center;">
              <span style="font-size:24px;font-weight:800;letter-spacing:4px;color:#B2905F;font-family:Georgia,serif;text-transform:uppercase;">
                ClosetRush
              </span>
            </td>
          </tr>

          <!-- Success Banner -->
          <tr>
            <td style="padding:40px 40px 20px;text-align:center;">
              <div style="width:56px;height:56px;background-color:#F0FDF4;border:2px solid #BBF7D0;border-radius:50%;display:inline-block;line-height:56px;text-align:center;margin-bottom:20px;">
                <span style="font-size:28px;color:#15803D;font-weight:bold;">âœ“</span>
              </div>
              <h1 style="margin:0 0 10px;font-size:24px;font-weight:700;color:#0F172A;font-family:Georgia,serif;">
                Order Confirmed!
              </h1>
              <p style="margin:0;font-size:14px;color:#555;line-height:1.6;font-weight:500;">
                Hi ${userName}, your ${isBuy ? 'purchase' : 'subscription'} has been successfully placed. Here are your order details:
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:none;border-top:1px solid #e5e0d5;margin:0;" />
            </td>
          </tr>

          <!-- Order Summary Section -->
          <tr>
            <td style="padding:30px 40px;">
              <h3 style="margin:0 0 16px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#B2905F;font-family:Georgia,serif;">
                Order Summary
              </h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;line-height:2.0;color:#444;">
                <tr>
                  <td width="40%" style="font-weight:bold;color:#666;">Order ID:</td>
                  <td width="60%" style="font-weight:bold;color:#0F172A;">${bundleOrderId}</td>
                </tr>
                <tr>
                  <td style="font-weight:bold;color:#666;">Bundle Item:</td>
                  <td style="color:#0F172A;">${bundleName}</td>
                </tr>
                <tr>
                  <td style="font-weight:bold;color:#666;">Order Type:</td>
                  <td style="color:#0F172A;text-transform:uppercase;font-weight:700;">${orderType}</td>
                </tr>
                <tr>
                  <td style="font-weight:bold;color:#666;">Service Duration:</td>
                  <td style="color:#0F172A;">${duration}</td>
                </tr>
                <tr>
                  <td style="font-weight:bold;color:#666;">Start Date:</td>
                  <td style="color:#0F172A;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="font-weight:bold;color:#666;vertical-align:top;padding-top:4px;">Delivery Address:</td>
                  <td style="color:#0F172A;line-height:1.4;padding-top:4px;">${deliveryAddress}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Next Bedsheet Arrival Info Block -->
          <tr>
            <td style="padding:0 40px 10px;">
              <div style="background-color:#F5F0E8;border-left:4px solid #B2905F;padding:20px;margin-bottom:20px;">
                <h4 style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0F172A;text-transform:uppercase;letter-spacing:1px;font-family:Georgia,serif;">
                  â° ${arrivalTitle}
                </h4>
                <p style="margin:0;font-size:12.5px;color:#555;line-height:1.6;">
                  ${arrivalDescription}
                </p>
              </div>
            </td>
          </tr>

          <!-- Pricing Table -->
          <tr>
            <td style="padding:20px 40px 30px;">
              <h3 style="margin:0 0 16px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#B2905F;font-family:Georgia,serif;">
                Payment Details
              </h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;line-height:1.8;color:#444;border-collapse:collapse;">
                <tr style="border-bottom:1px solid #f1f1f1;">
                  <td style="padding:8px 0;color:#666;">Base Price:</td>
                  <td align="right" style="padding:8px 0;font-weight:bold;color:#0F172A;">â‚¹${price}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f1f1;">
                  <td style="padding:8px 0;color:#666;">GST (18% Included):</td>
                  <td align="right" style="padding:8px 0;font-weight:bold;color:#0F172A;">Included â‚¹${gst}</td>
                </tr>
                <tr style="border-bottom:1px solid #f1f1f1;">
                  <td style="padding:8px 0;color:#666;">Security Deposit:</td>
                  <td align="right" style="padding:8px 0;font-weight:bold;color:#0F172A;">â‚¹${securityDeposit}</td>
                </tr>
                ${discount > 0 ? `
                <tr style="border-bottom:1px solid #f1f1f1;color:#16A34A;">
                  <td style="padding:8px 0;">Coupon Discount:</td>
                  <td align="right" style="padding:8px 0;font-weight:bold;">-â‚¹${discount}</td>
                </tr>
                ` : ''}
                <tr>
                  <td style="padding:12px 0 0;font-size:15px;font-weight:bold;color:#0F172A;">Total Paid Amount:</td>
                  <td align="right" style="padding:12px 0 0;font-size:18px;font-weight:900;color:#B2905F;">â‚¹${totalPrice}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:none;border-top:1px solid #e5e0d5;margin:0;" />
            </td>
          </tr>

          <!-- Need Help banner -->
          <tr>
            <td style="padding:30px 40px;text-align:center;">
              <h4 style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0F172A;font-family:Georgia,serif;">
                Have questions or need to reschedule?
              </h4>
              <p style="margin:0;font-size:12px;color:#666;line-height:1.6;">
                You can easily reschedule swaps or create support requests directly in your Customer Dashboard, or email us at 
                <a href="mailto:contact@closetrush.in" style="color:#B2905F;text-decoration:none;font-weight:bold;">contact@closetrush.in</a>
              </p>
            </td>
          </tr>

          <!-- Footer Bar -->
          <tr>
            <td style="background-color:#0F172A;padding:24px 40px;text-align:center;">
              <p style="margin:0 0 4px;font-size:11px;color:#aaa;font-weight:600;">
                Â© ${new Date().getFullYear()} ClosetRush. All rights reserved.
              </p>
              <p style="margin:0;font-size:11px;">
                <a href="https://closetrush.in" style="color:#B2905F;text-decoration:none;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">closetrush.in</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim(),
  };

  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send cancellation confirmation email to the user
 * @param {string} to - user email address
 * @param {object} details - details of cancellation (name, planName, refundAmount)
 */
export async function sendCancellationEmailToUser(to, details) {
  const { userName, planName, refundAmount } = details;
  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    to,
    subject: `Subscription Cancelled: Refund Pending - ClosetRush`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Subscription Cancelled</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F0E8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F0E8;padding:40px 10px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e0d5;max-width:600px;width:100%;">
          <tr>
            <td style="background-color:#0F172A;padding:32px 40px;text-align:center;">
              <span style="font-size:24px;font-weight:800;letter-spacing:4px;color:#B2905F;font-family:Georgia,serif;text-transform:uppercase;">
                ClosetRush
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 40px 20px;text-align:center;">
              <h1 style="margin:0 0 10px;font-size:22px;font-weight:700;color:#0F172A;font-family:Georgia,serif;">
                Subscription Cancelled
              </h1>
              <p style="margin:0;font-size:14px;color:#555;line-height:1.6;">
                Hi ${userName}, your ClosetRush plan subscription has been cancelled.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px 30px;">
              <div style="background-color:#F9F9F9;border:1px solid #EAEAEA;padding:20px;font-size:13px;line-height:1.8;color:#444;">
                <p style="margin:0 0 8px;"><strong>Cancelled Plan:</strong> ${planName}</p>
                <p style="margin:0 0 8px;"><strong>Security Deposit Paid:</strong> â‚¹${refundAmount}</p>
                <p style="margin:0;"><strong>Refund Status:</strong> <span style="color:#B2905F;font-weight:bold;">PENDING RETURN</span></p>
              </div>
              <p style="font-size:13px;color:#555;line-height:1.6;margin-top:20px;">
                Our logistics staff will coordinate the final pickup of ClosetRush linens from your address. Once the items are collected and verified, your security deposit of <strong>â‚¹${refundAmount}</strong> will be refunded to your original payment account.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0F172A;padding:24px 40px;text-align:center;color:#aaa;font-size:11px;">
              Â© ${new Date().getFullYear()} ClosetRush. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send cancellation alert email to the admin
 * @param {string} adminEmail - contact support/admin email
 * @param {object} details - details of cancellation (name, email, phone, planName, refundAmount)
 */
export async function sendCancellationEmailToAdmin(adminEmail, details) {
  const { userName, userEmail, userPhone, planName, refundAmount } = details;
  const mailOptions = {
    from: `"ClosetRush Notifications" <${fromEmail}>`,
    to: adminEmail,
    subject: `ALERT: Subscription Cancelled & Refund Due for ${userName}`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Subscription Cancelled Alert</title>
</head>
<body style="font-family:'Segoe UI',Arial,sans-serif;color:#333;background:#FCFBF9;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #DDD;padding:30px;border-top:4px solid #B2905F;">
    <h2 style="font-family:Georgia,serif;margin-top:0;">Subscription Cancelled Alert</h2>
    <p>A customer has cancelled their subscription plan. A security deposit refund is pending processing.</p>
    
    <table width="100%" cellpadding="5" style="border-collapse:collapse;margin:20px 0;font-size:14px;">
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td width="40%"><strong>Customer Name:</strong></td>
        <td>${userName}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Customer Email:</strong></td>
        <td>${userEmail}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Customer Phone:</strong></td>
        <td>${userPhone || "Not Provided"}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Cancelled Plan:</strong></td>
        <td>${planName}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Refund Deposit Amount:</strong></td>
        <td style="color:#B2905F;font-weight:bold;">â‚¹${refundAmount}</td>
      </tr>
    </table>
    
    <p style="font-size:13px;color:#666;">
      Please coordinate the linen collection from their address. Once collected, update the refund status on the Admin panel Refunds tab and return the deposit via the payment gateway.
    </p>
  </div>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send subscription pause email to the user
 * @param {string} to - user email
 * @param {object} details - details of pause (name, planName, duration, resumeDate, pauseAction)
 */
export async function sendPauseEmailToUser(to, details) {
  const { userName, planName, duration, resumeDate, pauseAction } = details;
  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    to,
    subject: `Vacation Mode Activated: Subscription Paused - ClosetRush`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Subscription Paused</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F0E8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F0E8;padding:40px 10px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e0d5;max-width:600px;width:100%;">
          <tr>
            <td style="background-color:#0F172A;padding:32px 40px;text-align:center;">
              <span style="font-size:24px;font-weight:800;letter-spacing:4px;color:#B2905F;font-family:Georgia,serif;text-transform:uppercase;">
                ClosetRush
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 40px 20px;text-align:center;">
              <h1 style="margin:0 0 10px;font-size:22px;font-weight:700;color:#0F172A;font-family:Georgia,serif;">
                Vacation Mode Activated
              </h1>
              <p style="margin:0;font-size:14px;color:#555;line-height:1.6;">
                Hi ${userName}, your subscription to <strong>${planName}</strong> has been paused.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px 30px;">
              <div style="background-color:#F9F9F9;border:1px solid #EAEAEA;padding:20px;font-size:13px;line-height:1.8;color:#444;">
                <p style="margin:0 0 8px;"><strong>Pause Duration:</strong> ${duration}</p>
                <p style="margin:0 0 8px;"><strong>Resumes Automatically On:</strong> ${new Date(resumeDate).toLocaleDateString()}</p>
                <p style="margin:0 0 8px;"><strong>Linen Preference:</strong> ${pauseAction === "pickup" ? "Schedule pickup (linens collected)" : "Hold sheets (keep them with you)"}</p>
                <p style="margin:0;"><strong>Status:</strong> <span style="color:#B2905F;font-weight:bold;">PAUSED</span></p>
              </div>
              <p style="font-size:13px;color:#555;line-height:1.6;margin-top:20px;">
                While paused, billing cycles and monthly delivery swaps are stopped. If you requested a linen pickup, our logistics team will contact you shortly to coordinate collection. You can resume service at any time from your Customer Dashboard.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0F172A;padding:24px 40px;text-align:center;color:#aaa;font-size:11px;">
              Â© ${new Date().getFullYear()} ClosetRush. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send pause alert email to the admin
 * @param {string} adminEmail - contact support/admin email
 * @param {object} details - details of pause (name, email, phone, planName, duration, resumeDate, pauseAction)
 */
export async function sendPauseEmailToAdmin(adminEmail, details) {
  const { userName, userEmail, userPhone, planName, duration, resumeDate, pauseAction } = details;
  const mailOptions = {
    from: `"ClosetRush Notifications" <${fromEmail}>`,
    to: adminEmail,
    subject: `ALERT: Subscription Paused by ${userName} (Vacation Mode)`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Subscription Paused Alert</title>
</head>
<body style="font-family:'Segoe UI',Arial,sans-serif;color:#333;background:#FCFBF9;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #DDD;padding:30px;border-top:4px solid #B2905F;">
    <h2 style="font-family:Georgia,serif;margin-top:0;">Subscription Paused Alert</h2>
    <p>A customer has activated Vacation Mode and paused their subscription.</p>
    
    <table width="100%" cellpadding="5" style="border-collapse:collapse;margin:20px 0;font-size:14px;">
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td width="40%"><strong>Customer Name:</strong></td>
        <td>${userName}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Customer Email:</strong></td>
        <td>${userEmail}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Customer Phone:</strong></td>
        <td>${userPhone || "Not Provided"}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Active Plan:</strong></td>
        <td>${planName}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Pause Duration:</strong></td>
        <td>${duration}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Resumes On:</strong></td>
        <td>${new Date(resumeDate).toLocaleDateString()}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Linen Preference:</strong></td>
        <td style="color:#B2905F;font-weight:bold;">${pauseAction === "pickup" ? "PICKUP REQUESTED" : "HOLD SHEETS"}</td>
      </tr>
    </table>
    
    <p style="font-size:13px;color:#666;">
      ${pauseAction === "pickup" ? "Please coordinate the linen collection from their address." : "No collection is needed; the user is keeping the sheets at home."}
    </p>
  </div>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send subscription resume email to the user
 * @param {string} to - user email
 * @param {object} details - details of resume (name, planName)
 */
export async function sendResumeEmailToUser(to, details) {
  const { userName, planName } = details;
  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    to,
    subject: `Welcome Back! Subscription Resumed - ClosetRush`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Subscription Resumed</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F0E8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F0E8;padding:40px 10px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e0d5;max-width:600px;width:100%;">
          <tr>
            <td style="background-color:#0F172A;padding:32px 40px;text-align:center;">
              <span style="font-size:24px;font-weight:800;letter-spacing:4px;color:#B2905F;font-family:Georgia,serif;text-transform:uppercase;">
                ClosetRush
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 40px 20px;text-align:center;">
              <h1 style="margin:0 0 10px;font-size:22px;font-weight:700;color:#0F172A;font-family:Georgia,serif;">
                Subscription Resumed!
              </h1>
              <p style="margin:0;font-size:14px;color:#555;line-height:1.6;">
                Hi ${userName}, welcome back! Your subscription to <strong>${planName}</strong> has been resumed.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px 30px;font-size:13px;color:#555;line-height:1.6;">
              Billing cycles and your sheet swap schedules have been successfully restored. Our logistics team will include your address in our next swap delivery cycle.
            </td>
          </tr>
          <tr>
            <td style="background-color:#0F172A;padding:24px 40px;text-align:center;color:#aaa;font-size:11px;">
              Â© ${new Date().getFullYear()} ClosetRush. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send resume alert email to the admin
 * @param {string} adminEmail - contact support/admin email
 * @param {object} details - details of resume (name, email, phone, planName)
 */
export async function sendResumeEmailToAdmin(adminEmail, details) {
  const { userName, userEmail, userPhone, planName } = details;
  const mailOptions = {
    from: `"ClosetRush Notifications" <${fromEmail}>`,
    to: adminEmail,
    subject: `ALERT: Subscription Resumed by ${userName}`,
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Subscription Resumed Alert</title>
</head>
<body style="font-family:'Segoe UI',Arial,sans-serif;color:#333;background:#FCFBF9;padding:20px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #DDD;padding:30px;border-top:4px solid #B2905F;">
    <h2 style="font-family:Georgia,serif;margin-top:0;">Subscription Resumed Alert</h2>
    <p>A customer has resumed their paused subscription plan.</p>
    
    <table width="100%" cellpadding="5" style="border-collapse:collapse;margin:20px 0;font-size:14px;">
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td width="40%"><strong>Customer Name:</strong></td>
        <td>${userName}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Customer Email:</strong></td>
        <td>${userEmail}</td>
      </tr>
      <tr style="background:#F9F9F9;border-bottom:1px solid #EEE;">
        <td><strong>Customer Phone:</strong></td>
        <td>${userPhone || "Not Provided"}</td>
      </tr>
      <tr style="border-bottom:1px solid #EEE;">
        <td><strong>Resumed Plan:</strong></td>
        <td>${planName}</td>
      </tr>
    </table>
    
    <p style="font-size:13px;color:#666;">
      Please include this address in the upcoming logistics delivery scheduling.
    </p>
  </div>
</body>
</html>
    `.trim()
  };
  await getTransporter()?.sendMail(mailOptions);
}

/**
 * Send a daily performance digest email to a partner / PG owner
 * @param {string} to - partner email
 * @param {object} data - digest payload
 * @param {string} data.partnerName - partner / PG name
 * @param {string} data.code - referral code
 * @param {string} data.referralUrl - full referral URL
 * @param {number} data.discountPercent - tenant discount %
 * @param {number} data.commissionRate - partner commission %
 * @param {number} data.todaySignups - signups count today
 * @param {Array}  data.todaySignupsList - [{name, email, time}]
 * @param {number} data.todayOrders - orders count today
 * @param {number} data.todayRevenue - revenue today
 * @param {number} data.todayCommission - estimated commission today
 * @param {number} data.allTimeSignups - total signups ever
 * @param {number} data.allTimeOrders - total orders ever
 * @param {number} data.allTimeRevenue - total revenue ever
 * @param {number} data.allTimeCommission - total commission earned
 * @param {number} data.commissionPaid - already paid out
 * @param {number} data.commissionDue - pending payout
 * @param {boolean} data.isTest - whether this is a test/demo email
 */
export async function sendPartnerDailyReportEmail(to, data) {
  const {
    partnerName = "Partner",
    code = "",
    referralUrl = "https://closetrush.in",
    discountPercent = 10,
    commissionRate = 10,
    todaySignups = 0,
    todaySignupsList = [],
    todayOrders = 0,
    todayRevenue = 0,
    todayCommission = 0,
    allTimeSignups = 0,
    allTimeOrders = 0,
    allTimeRevenue = 0,
    allTimeCommission = 0,
    commissionPaid = 0,
    commissionDue = 0,
    isTest = false,
  } = data;

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const subjectLine = isTest
    ? `ClosetRush Partner Digest (Preview) - ${today}`
    : `ClosetRush Daily Partner Summary - ${today}`;

  // Tips for partner growth
  const partnerTips = [
    "Place your QR poster at high-traffic spots like dining areas or reception to increase signups.",
    "Share your referral link with new tenants during check-in for maximum conversion.",
    "Post an update on your community WhatsApp group about sanitized bedsheet subscriptions.",
    "Signups typically increase on weekends â€” plan your link sharing for Saturday and Sunday.",
  ];
  const selectedTip = partnerTips[Math.floor(Math.random() * partnerTips.length)];

  // Plain Text Version (Essential for Google Spam Score & MIME multipart/alternative)
  const textBody = `
ClosetRush Partner Performance Digest
====================================
Date: ${today}
Partner: ${partnerName}
Referral Code: ${code}

TODAY'S SUMMARY:
- New Signups: ${todaySignups}
- Orders Placed: ${todayOrders}
- Revenue Generated: INR ${todayRevenue.toLocaleString("en-IN")}
- Commission Earned (${commissionRate}%): INR ${todayCommission.toLocaleString("en-IN")}

ALL-TIME PERFORMANCE:
- Total Signups: ${allTimeSignups}
- Total Orders: ${allTimeOrders}
- Total Revenue: INR ${allTimeRevenue.toLocaleString("en-IN")}
- Total Commission Earned: INR ${allTimeCommission.toLocaleString("en-IN")}
- Commission Settled: INR ${commissionPaid.toLocaleString("en-IN")}
- Pending Balance Due: INR ${commissionDue.toLocaleString("en-IN")}

YOUR REFERRAL DETAILS:
- Code: ${code}
- Link: ${referralUrl}
- Tenant Discount: ${discountPercent}% off
- Your Commission: ${commissionRate}% per order

Tip: ${selectedTip}

---
ClosetRush â€¢ Managed by Trendleap Info
You are receiving this summary because your account is registered as an active PG/Affiliate Partner.
Support: contact@closetrush.in | Website: https://closetrush.in
To adjust notification preferences, reply directly to this email.
`.trim();

  // Signup rows HTML if signups occurred today
  const signupRowsHtml = todaySignupsList.length > 0
    ? todaySignupsList.map((s, i) => `
      <tr style="border-bottom:1px solid #f1f5f9;">
        <td style="padding:10px 12px;font-size:13px;color:#64748b;">${i + 1}</td>
        <td style="padding:10px 12px;font-size:13px;color:#0f172a;font-weight:600;">${s.name || "Customer"}</td>
        <td style="padding:10px 12px;font-size:13px;color:#475569;">${s.email || "â€”"}</td>
        <td style="padding:10px 12px;font-size:13px;color:#64748b;text-align:right;">${s.time || "â€”"}</td>
      </tr>
    `).join("")
    : "";

  // Clean, high-deliverability HTML layout (no spam triggers, clean styling)
  const htmlBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ClosetRush Partner Summary</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;line-height:1.6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.05);">

          <!-- Header -->
          <tr>
            <td style="background-color:#0f172a;padding:24px 32px;text-align:left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:20px;font-weight:800;letter-spacing:1px;color:#ffffff;text-transform:uppercase;">
                      ClosetRush
                    </span>
                    <span style="font-size:11px;font-weight:600;color:#94a3b8;display:block;margin-top:2px;letter-spacing:0.5px;">
                      Partner Performance Digest
                    </span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:4px 10px;background-color:#1e293b;border:1px solid #334155;color:#e2e8f0;font-size:11px;font-weight:600;border-radius:4px;">
                      ${today}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${isTest ? `
          <!-- Preview Notice -->
          <tr>
            <td style="background-color:#f1f5f9;padding:10px 32px;border-bottom:1px solid #e2e8f0;">
              <p style="margin:0;font-size:12px;color:#475569;font-weight:500;">
                <strong>Notice:</strong> This is a preview test report generated from your ClosetRush admin panel.
              </p>
            </td>
          </tr>
          ` : ""}

          <!-- Greeting -->
          <tr>
            <td style="padding:28px 32px 16px;">
              <h1 style="margin:0 0 6px;font-size:18px;font-weight:700;color:#0f172a;">
                Hello, ${partnerName}
              </h1>
              <p style="margin:0;font-size:14px;color:#64748b;">
                Here is your daily activity and earnings summary for <strong>${today}</strong>.
              </p>
            </td>
          </tr>

          <!-- Key Metrics Cards (Today) -->
          <tr>
            <td style="padding:8px 32px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <!-- Signups -->
                  <td width="32%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:16px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;">Today's Signups</div>
                    <div style="font-size:26px;font-weight:800;color:#0f172a;margin:6px 0 2px;">${todaySignups}</div>
                    <div style="font-size:11px;color:#16a34a;font-weight:600;">${todaySignups === 1 ? "1 User" : `${todaySignups} Users`}</div>
                  </td>
                  <td width="2%">&nbsp;</td>
                  <!-- Orders -->
                  <td width="32%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:16px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;">Today's Orders</div>
                    <div style="font-size:26px;font-weight:800;color:#0f172a;margin:6px 0 2px;">${todayOrders}</div>
                    <div style="font-size:11px;color:#0284c7;font-weight:600;">â‚¹${todayRevenue.toLocaleString("en-IN")} sales</div>
                  </td>
                  <td width="2%">&nbsp;</td>
                  <!-- Commission -->
                  <td width="32%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:16px 12px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;">Your Commission</div>
                    <div style="font-size:26px;font-weight:800;color:#0f172a;margin:6px 0 2px;">â‚¹${todayCommission.toLocaleString("en-IN")}</div>
                    <div style="font-size:11px;color:#7c3aed;font-weight:600;">@ ${commissionRate}% rate</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${todaySignupsList.length > 0 ? `
          <!-- Today's Signups Table -->
          <tr>
            <td style="padding:0 32px 24px;">
              <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#0f172a;">
                Today's Registered Users
              </h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:6px;overflow:hidden;border-collapse:collapse;">
                <thead>
                  <tr style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;">
                    <th style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;text-align:left;">#</th>
                    <th style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;text-align:left;">Name</th>
                    <th style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;text-align:left;">Email</th>
                    <th style="padding:8px 12px;font-size:11px;font-weight:700;color:#64748b;text-align:right;">Time</th>
                  </tr>
                </thead>
                <tbody>
                  ${signupRowsHtml}
                </tbody>
              </table>
            </td>
          </tr>
          ` : ""}

          <!-- All-Time Performance Summary -->
          <tr>
            <td style="padding:0 32px 24px;">
              <div style="background-color:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:16px 20px;">
                <h2 style="margin:0 0 12px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#0f172a;">
                  All-Time Performance & Balance
                </h2>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;">
                  <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:6px 0;color:#64748b;">Total Signups</td>
                    <td align="right" style="padding:6px 0;font-weight:700;color:#0f172a;">${allTimeSignups}</td>
                  </tr>
                  <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:6px 0;color:#64748b;">Total Orders</td>
                    <td align="right" style="padding:6px 0;font-weight:700;color:#0f172a;">${allTimeOrders}</td>
                  </tr>
                  <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:6px 0;color:#64748b;">Total Revenue Generated</td>
                    <td align="right" style="padding:6px 0;font-weight:700;color:#0f172a;">â‚¹${allTimeRevenue.toLocaleString("en-IN")}</td>
                  </tr>
                  <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:6px 0;color:#64748b;">Total Commission Earned</td>
                    <td align="right" style="padding:6px 0;font-weight:700;color:#7c3aed;">â‚¹${allTimeCommission.toLocaleString("en-IN")}</td>
                  </tr>
                  <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:6px 0;color:#64748b;">Commission Settled (Paid)</td>
                    <td align="right" style="padding:6px 0;font-weight:700;color:#16a34a;">â‚¹${commissionPaid.toLocaleString("en-IN")}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0 0;font-weight:700;color:#0f172a;">Pending Settlement (Due)</td>
                    <td align="right" style="padding:8px 0 0;font-size:15px;font-weight:800;color:#0f172a;">â‚¹${commissionDue.toLocaleString("en-IN")}</td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

          <!-- Referral Code Box -->
          <tr>
            <td style="padding:0 32px 28px;">
              <div style="background-color:#f8fafc;border:1px dashed #cbd5e1;border-radius:6px;padding:16px 20px;text-align:center;">
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;">Your Referral Code</div>
                <div style="font-size:22px;font-weight:800;letter-spacing:4px;color:#0f172a;font-family:monospace;margin:6px 0;">${code}</div>
                <p style="margin:4px 0 12px;font-size:12px;color:#64748b;">
                  Tenants receive ${discountPercent}% discount â€¢ You earn ${commissionRate}% commission per order
                </p>
                <div style="font-size:12px;word-break:break-all;">
                  <a href="${referralUrl}" target="_blank" style="color:#2563eb;text-decoration:underline;font-weight:600;">
                    ${referralUrl}
                  </a>
                </div>
              </div>
            </td>
          </tr>

          <!-- Pro Tip -->
          <tr>
            <td style="padding:0 32px 24px;">
              <div style="background-color:#eff6ff;border-left:3px solid #3b82f6;border-radius:4px;padding:12px 16px;">
                <div style="font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">Growth Tip</div>
                <p style="margin:0;font-size:12px;color:#1e40af;line-height:1.5;">${selectedTip}</p>
              </div>
            </td>
          </tr>

          <!-- Footer (CAN-SPAM Compliant) -->
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:24px 32px;font-size:11px;color:#64748b;line-height:1.6;">
              <p style="margin:0 0 6px;">
                Â© ${new Date().getFullYear()} ClosetRush â€¢ Managed by Trendleap Info Pvt. Ltd.
              </p>
              <p style="margin:0 0 6px;">
                You are receiving this automated daily digest because your account is registered as an active partner.
              </p>
              <p style="margin:0;">
                Questions or support? Reply to this email or contact us at <a href="mailto:contact@closetrush.in" style="color:#2563eb;text-decoration:none;">contact@closetrush.in</a>.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const mailOptions = {
    from: `"ClosetRush" <${fromEmail}>`,
    replyTo: fromEmail,
    to,
    subject: subjectLine,
    text: textBody,
    html: htmlBody,
    headers: {
      "X-Mailer": "ClosetRush Platform",
      "X-Report-Type": "DailyPartnerDigest",
      "List-Unsubscribe": `<mailto:${fromEmail}?subject=Unsubscribe%20${encodeURIComponent(code)}>`,
    },
  };

  const info = await getTransporter()?.sendMail(mailOptions);
  console.log(`[MAILER] Partner daily digest sent to ${to}. Message ID: ${info?.messageId}`);
  return info;
}
// ─────────────────────────────────────────────────────────────────────────────
// D2C RETURN, CANCELLATION & REFUND NOTIFICATION EMAILS
// These use the same layout helper (orderEmailLayout) as D2C order confirmations.
// All amounts in rupees for display only — paise stored in DB, never in emails.
// ─────────────────────────────────────────────────────────────────────────────

function fmtRupees(paise) {
  if (paise == null) return "—";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}
function fmtDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

/** Return/cancellation request received — customer */
export async function sendReturnRequestReceivedEmail(to, { customerName, requestId, orderRef, reason, resolution, shippingNote, dashboardUrl }) {
  const subject = `Return Request Submitted — ${requestId} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#D94B40;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Request received</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;line-height:1.3;">We've got your return request</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, your return request has been submitted and is under review by our team.</p>
    </td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;font-size:13px;">
        <tr><td style="padding:10px 12px;color:#53635c;">Request ID</td><td align="right" style="padding:10px 12px;font-weight:bold;color:#191919;">${escapeEmailHtml(requestId)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Order</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(orderRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Reason</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(reason)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Preferred resolution</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(resolution)}</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:13px;color:#39443f;line-height:1.6;">${escapeEmailHtml(shippingNote || "Our team will be in touch with next steps.")}</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Track Request</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to,
    subject,
    html: orderEmailLayout(content),
    text: `Return request ${requestId} received for order ${orderRef}. Reason: ${reason}. Resolution: ${resolution}. ${shippingNote || ""} Track at: ${dashboardUrl}`,
  });
}

/** Request approved — customer */
export async function sendReturnRequestApprovedEmail(to, { customerName, requestId, orderRef, approvedResolution, shippingNote, dashboardUrl }) {
  const subject = `Return Request Approved — ${requestId} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#15803D;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Request approved</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">Your return has been approved</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, we have reviewed and approved your return request.</p>
    </td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;font-size:13px;">
        <tr><td style="padding:10px 12px;color:#53635c;">Request ID</td><td align="right" style="padding:10px 12px;font-weight:bold;color:#191919;">${escapeEmailHtml(requestId)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Order</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(orderRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Resolution</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(approvedResolution || "—")}</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:13px;color:#39443f;line-height:1.6;">${escapeEmailHtml(shippingNote || "Next steps will be shared shortly.")}</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">View Details</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Return request ${requestId} approved. Resolution: ${approvedResolution}. ${shippingNote || ""} View at: ${dashboardUrl}`,
  });
}

/** Request rejected — customer */
export async function sendReturnRequestRejectedEmail(to, { customerName, requestId, orderRef, rejectionReason, dashboardUrl }) {
  const subject = `Return Request Update — ${requestId} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#D94B40;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Request update</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">We could not approve this return</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, unfortunately we were unable to approve return request ${escapeEmailHtml(requestId)} for order ${escapeEmailHtml(orderRef)}.</p>
    </td></tr>
    ${rejectionReason ? `<tr><td style="padding:0 28px 20px;"><p style="margin:0;font-size:13px;color:#39443f;line-height:1.6;"><strong>Reason:</strong> ${escapeEmailHtml(rejectionReason)}</p></td></tr>` : ""}
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:13px;color:#53635c;">If you believe this is an error, please contact us at <a href="mailto:contact@closetrush.in" style="color:#233D35;font-weight:bold;">contact@closetrush.in</a>.</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">View Dashboard</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Return request ${requestId} could not be approved. ${rejectionReason ? "Reason: " + rejectionReason : ""} Contact: contact@closetrush.in`,
  });
}

/** Refund initiated — customer (NOT a success confirmation) */
export async function sendRefundInitiatedEmail(to, { customerName, refundRef, orderRef, amountRupees, dashboardUrl }) {
  const subject = `Refund Initiated — ${refundRef} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#B45309;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Refund in progress</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">Your refund has been initiated</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, your refund has been submitted to the payment gateway and is being processed.</p>
    </td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;font-size:13px;">
        <tr><td style="padding:10px 12px;color:#53635c;">Refund reference</td><td align="right" style="padding:10px 12px;font-weight:bold;color:#191919;">${escapeEmailHtml(refundRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Order</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(orderRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Amount</td><td align="right" style="padding:0 12px 10px;font-weight:bold;color:#191919;">${escapeEmailHtml(amountRupees)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Status</td><td align="right" style="padding:0 12px 10px;color:#B45309;font-weight:bold;">Processing</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:12px;color:#53635c;font-style:italic;">This email confirms that the refund has been submitted. Settlement to your original payment method typically takes 5–7 business days after confirmation.</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Track Refund</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Refund ${refundRef} initiated for order ${orderRef}. Amount: ${amountRupees}. Processing — typically 5–7 business days. Track at: ${dashboardUrl}`,
  });
}

/** Refund successfully processed — customer (triggered ONLY by webhook confirmation) */
export async function sendRefundProcessedEmail(to, { customerName, refundRef, orderRef, amountRupees, dashboardUrl }) {
  const subject = `Refund Confirmed — ${refundRef} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#15803D;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Refund confirmed</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">Your refund has been processed</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, your refund has been successfully processed by Razorpay.</p>
    </td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;font-size:13px;">
        <tr><td style="padding:10px 12px;color:#53635c;">Refund reference</td><td align="right" style="padding:10px 12px;font-weight:bold;color:#191919;">${escapeEmailHtml(refundRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Order</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(orderRef)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Amount refunded</td><td align="right" style="padding:0 12px 10px;font-weight:bold;color:#233D35;font-size:15px;">${escapeEmailHtml(amountRupees)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Status</td><td align="right" style="padding:0 12px 10px;color:#15803D;font-weight:bold;">Processed</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:12px;color:#53635c;font-style:italic;">The amount will appear in your original payment method within 5–7 business days depending on your bank.</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">View Dashboard</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Refund ${refundRef} processed for order ${orderRef}. Amount: ${amountRupees}. Allow 5–7 business days for settlement. View at: ${dashboardUrl}`,
  });
}

/** Refund failed — customer */
export async function sendRefundFailedEmail(to, { customerName, refundRef, orderRef, failureReason: reason, supportUrl }) {
  const subject = `Refund Update — ${refundRef} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#D94B40;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Action required</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">We encountered an issue with your refund</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, unfortunately the refund for order ${escapeEmailHtml(orderRef)} could not be completed at this time.</p>
    </td></tr>
    ${reason ? `<tr><td style="padding:0 28px 20px;"><p style="margin:0;font-size:13px;color:#39443f;line-height:1.6;"><strong>Details:</strong> ${escapeEmailHtml(reason)}</p></td></tr>` : ""}
    <tr><td style="padding:0 28px 20px;">
      <p style="margin:0;font-size:13px;color:#53635c;">Our team will review this and contact you. You can also reach us at <a href="mailto:contact@closetrush.in" style="color:#233D35;font-weight:bold;">contact@closetrush.in</a>.</p>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(supportUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Contact Support</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Refund ${refundRef} for order ${orderRef} encountered an issue. ${reason || ""} Contact: contact@closetrush.in`,
  });
}

/** Replacement dispatched — customer */
export async function sendReplacementDispatchedEmail(to, { customerName, replacementRequestId, orderRef, trackingRef, dashboardUrl }) {
  const subject = `Replacement Dispatched — ${replacementRequestId} · ClosetRush`;
  const content = `
    <tr><td style="padding:32px 28px 20px;">
      <p style="margin:0 0 6px;color:#15803D;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">On its way</p>
      <h1 style="margin:0 0 12px;color:#233D35;font-family:Georgia,serif;font-size:22px;">Your replacement has been dispatched</h1>
      <p style="margin:0;color:#39443f;font-size:14px;line-height:1.7;">Hi ${escapeEmailHtml(customerName)}, your replacement for order ${escapeEmailHtml(orderRef)} is on its way.</p>
    </td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#F8F7F2;font-size:13px;">
        <tr><td style="padding:10px 12px;color:#53635c;">Reference</td><td align="right" style="padding:10px 12px;font-weight:bold;color:#191919;">${escapeEmailHtml(replacementRequestId)}</td></tr>
        <tr><td style="padding:0 12px 10px;color:#53635c;">Original order</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(orderRef)}</td></tr>
        ${trackingRef ? `<tr><td style="padding:0 12px 10px;color:#53635c;">Tracking</td><td align="right" style="padding:0 12px 10px;color:#191919;">${escapeEmailHtml(trackingRef)}</td></tr>` : ""}
      </table>
    </td></tr>
    <tr><td align="center" style="padding:4px 28px 28px;">
      <a href="${escapeEmailHtml(dashboardUrl)}" style="display:inline-block;padding:12px 20px;background:#233D35;color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;">Track Replacement</a>
    </td></tr>`;
  return getRequiredTransporter().sendMail({
    from: `"ClosetRush" <${fromEmail}>`, to, subject,
    html: orderEmailLayout(content),
    text: `Replacement ${replacementRequestId} dispatched for order ${orderRef}.${trackingRef ? " Tracking: " + trackingRef : ""} Track at: ${dashboardUrl}`,
  });
}
