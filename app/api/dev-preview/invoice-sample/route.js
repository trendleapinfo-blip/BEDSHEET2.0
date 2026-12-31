/**
 * GET /api/dev-preview/invoice-sample
 *
 * Returns a sample GST invoice PDF using mock data.
 * ONLY available when NODE_ENV !== "production" AND
 * NEXT_PUBLIC_DEV_PREVIEW_ENABLED === "true".
 *
 * Never expose real customer data. Never available in production.
 */

import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// ── Production guard ──────────────────────────────────────────────────────────
export async function GET() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.NEXT_PUBLIC_DEV_PREVIEW_ENABLED !== "true"
  ) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  // ── Inline PDF builder (copy of quote/pdf helpers, mock data only) ──────────
  function esc(str) {
    return String(str || "")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      .replace(/[^\x20-\x7E]/g, "");
  }
  function fmt(n) {
    const num = Number(n || 0);
    return isNaN(num) ? "0.00" : num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtDate(d) {
    return new Date(d || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }
  function wrapText(str, max) {
    const s = String(str || ""); const lines = []; let i = 0;
    while (i < s.length) {
      let end = Math.min(i + max, s.length);
      if (end < s.length) { const sp = s.lastIndexOf(" ", end); if (sp > i) end = sp; }
      lines.push(s.substring(i, end).trim()); i = end;
      while (i < s.length && s[i] === " ") i++;
    }
    return lines;
  }

  // Load logo
  let brandLogo = null;
  try {
    const data = fs.readFileSync(path.join(process.cwd(), "public", "logo.jpg"));
    for (let i = 2; i < data.length - 9; i++) {
      if (data[i] !== 0xff || data[i+1] < 0xc0 || data[i+1] > 0xc3) continue;
      brandLogo = { data, height: data.readUInt16BE(i+5), width: data.readUInt16BE(i+7) };
      break;
    }
  } catch {}

  // Mock order data
  const mock = {
    invoiceNo:       "CR-2025-000001",
    invoiceDate:     fmtDate(new Date()),
    orderDate:       fmtDate(new Date()),
    orderId:         "BSINPUR-PREVIEW001",
    customerName:    "Priya Sharma",
    customerPhone:   "9876543210",
    customerEmail:   "priya@example.com",
    customerAddress: "Flat 4B, Prestige Heights, MG Road, Bengaluru, Karnataka 560001",
    paymentId:       "pay_PreviewTestIGST123456",
    paymentMethod:   "UPI",
    paymentStatus:   "PAID",
    // Financial
    subtotal:        499,
    discountRupees:  0,
    taxableAmount:   499,
    taxType:         "IGST",
    gst:             24.95,
    cgst:            0,
    sgst:            0,
    igst:            24.95,
    shipping:        0,
    grandTotal:      523.95,
    // Line items
    lineItems: [
      { description: "Luffy Anime Bedsheet Set — The Anime Edit — Size: Single — HSN: 6302", qty: 1, rate: 499, amount: 499 },
    ],
    gstin:  "09AAMCC7044F1ZI",
    hsnCode: "6302",
    placeOfSupply: "Karnataka",
    supplierState: "Uttar Pradesh",
    amountInWords: "Five Hundred Twenty Three Rupees Only",
  };

  // Build PDF
  const W = 595.28, H = 841.89, ML = 45, MR = 45, CW = W - ML - MR;
  const streams = [];

  const rect = (x, y, w, h, r, g, b) => `${r} ${g} ${b} rg\n${x} ${y} ${w} ${h} re\nf\n`;
  const line = (x1, y1, x2, y2, r=0.78, g=0.78, b=0.78, lw=0.5) => `${lw} w\n${r} ${g} ${b} RG\n${x1} ${y1} m\n${x2} ${y2} l\nS\n`;
  const text = (x, y, str, font="/F1", size=10, r=0.15, g=0.15, b=0.15) =>
    `BT\n${font} ${size} Tf\n${r} ${g} ${b} rg\n${x} ${y} Td\n(${esc(str)}) Tj\nET\n`;
  const textR = (rx, y, str, font="/F1", size=10, r=0.15, g=0.15, b=0.15) =>
    text(rx - esc(str).length * size * 0.55, y, str, font, size, r, g, b);

  let Y = H - 50;

  // Header
  streams.push(rect(0, Y-10, W, 64, 0.10, 0.12, 0.16));
  if (brandLogo) streams.push(`q\n78 0 0 52 25 ${Y-2} cm\n/Im1 Do\nQ\n`);
  const lx = brandLogo ? ML+68 : ML;
  streams.push(text(lx, Y+20, "ClosetRush", "/F2", 22, 1, 1, 1));
  streams.push(text(lx, Y+6, "PREMIUM BEDDING & HOME TEXTILES", "/F2", 7.5, 0.18, 0.85, 0.75));
  streams.push(text(lx, Y-5, "Robertsganj, Sonbhadra, Uttar Pradesh - 231216  |  contact@closetrush.in", "/F1", 7.5, 0.55, 0.70, 0.68));
  streams.push(rect(W-MR-170, Y+2, 170, 28, 0.05, 0.50, 0.44));
  streams.push(text(W-MR-162, Y+10, "TAX INVOICE", "/F2", 11, 1, 1, 1));
  streams.push(text(W-MR-162, Y-1, "(SAMPLE / DEV ONLY)", "/F1", 7, 1, 0.8, 0.8));
  Y -= 40;

  // Meta bar
  Y -= 28;
  streams.push(rect(ML, Y-6, CW, 26, 0.94, 0.96, 0.96));
  streams.push(rect(ML, Y-6, 4, 26, 0.05, 0.50, 0.44));
  streams.push(text(ML+12, Y+5,  "INVOICE NO.", "/F2", 7, 0.05, 0.50, 0.44));
  streams.push(text(ML+12, Y-4,  `#${mock.invoiceNo}`, "/F2", 9, 0.10, 0.12, 0.16));
  const metaC = ML + CW/3;
  streams.push(text(metaC, Y+5,  "DATE", "/F2", 7, 0.05, 0.50, 0.44));
  streams.push(text(metaC, Y-4,  mock.invoiceDate, "/F1", 9, 0.10, 0.12, 0.16));
  const metaR2 = ML + (CW*2)/3;
  streams.push(text(metaR2, Y+5, "ORDER ID", "/F2", 7, 0.05, 0.50, 0.44));
  streams.push(text(metaR2, Y-4, mock.orderId, "/F1", 8.5, 0.10, 0.12, 0.16));

  // Bill To + From
  Y -= 32;
  const colW = CW/2 - 6, billBoxH = 110;
  streams.push(rect(ML, Y-billBoxH+14, colW, billBoxH, 0.96, 0.97, 0.97));
  streams.push(rect(ML, Y+13, colW, 3, 0.05, 0.50, 0.44));
  streams.push(text(ML+8, Y+2, "BILL TO", "/F2", 7.5, 0.05, 0.50, 0.44));
  let BY = Y-12;
  streams.push(text(ML+8, BY, mock.customerName, "/F2", 11, 0.10, 0.12, 0.16)); BY -= 14;
  streams.push(text(ML+8, BY, `Ph: ${mock.customerPhone}`, "/F1", 8.5, 0.30, 0.32, 0.36)); BY -= 13;
  streams.push(text(ML+8, BY, mock.customerEmail.substring(0,38), "/F1", 8.5, 0.30, 0.32, 0.36)); BY -= 13;
  wrapText(mock.customerAddress, 38).slice(0,3).forEach(al => { streams.push(text(ML+8, BY, al, "/F1", 8, 0.35, 0.37, 0.41)); BY -= 12; });

  const FX = ML+colW+12;
  streams.push(rect(FX, Y-billBoxH+14, colW, billBoxH, 0.96, 0.97, 0.97));
  streams.push(rect(FX, Y+13, colW, 3, 0.05, 0.50, 0.44));
  streams.push(text(FX+8, Y+2, "SUPPLIER", "/F2", 7.5, 0.05, 0.50, 0.44));
  let FY = Y-12;
  streams.push(text(FX+8, FY, "ClosetRush Bedding", "/F2", 10, 0.10, 0.12, 0.16)); FY -= 14;
  streams.push(text(FX+8, FY, "contact@closetrush.in", "/F1", 8.5, 0.30, 0.32, 0.36)); FY -= 13;
  streams.push(text(FX+8, FY, "Robertsganj, Sonbhadra", "/F1", 8, 0.35, 0.37, 0.41)); FY -= 12;
  streams.push(text(FX+8, FY, "Uttar Pradesh - 231216", "/F1", 8, 0.35, 0.37, 0.41)); FY -= 12;
  streams.push(text(FX+8, FY, `GSTIN: ${mock.gstin}`, "/F2", 8, 0.05, 0.50, 0.44)); FY -= 12;
  streams.push(text(FX+8, FY, `State Code: 09  |  HSN: ${mock.hsnCode}`, "/F1", 7.5, 0.45, 0.47, 0.52)); FY -= 12;
  streams.push(text(FX+8, FY, `Place of Supply: ${mock.placeOfSupply}`, "/F1", 7.5, 0.45, 0.47, 0.52));

  Y -= billBoxH + 14;

  // Table header
  Y -= 16;
  streams.push(rect(ML, Y-5, CW, 22, 0.10, 0.12, 0.16));
  const cD=ML+8, cQ=ML+300, cR=ML+345, cAR=ML+CW-4, cRR=ML+CW-90;
  streams.push(text(cD, Y+2, "DESCRIPTION (Product / HSN / Size)", "/F2", 8, 1, 1, 1));
  streams.push(text(cQ, Y+2, "QTY", "/F2", 8, 1, 1, 1));
  streams.push(text(cR, Y+2, "RATE (Rs.)", "/F2", 8, 1, 1, 1));
  streams.push(textR(cAR, Y+2, "AMOUNT (Rs.)", "/F2", 8, 1, 1, 1));

  Y -= 24;
  mock.lineItems.forEach((item, idx) => {
    const dl = wrapText(String(item.description), 50);
    const rowH = dl.length > 1 ? 32 : 22;
    streams.push(rect(ML, Y-rowH+14, CW, rowH, idx%2===0 ? 0.97 : 1, 0.98, 0.98));
    streams.push(text(cD, Y, dl[0], "/F1", 8.5, 0.12, 0.14, 0.18));
    if (dl[1]) streams.push(text(cD, Y-11, dl[1], "/F1", 8.5, 0.12, 0.14, 0.18));
    streams.push(text(cQ, Y, String(item.qty||1), "/F1", 9, 0.12, 0.14, 0.18));
    streams.push(textR(cRR, Y, fmt(item.rate), "/F1", 9, 0.20, 0.22, 0.26));
    streams.push(textR(cAR, Y, fmt(item.amount), "/F2", 9, 0.10, 0.12, 0.16));
    Y -= rowH;
  });
  streams.push(line(ML, Y+6, ML+CW, Y+6, 0.05, 0.50, 0.44, 0.8));
  Y -= 14;

  // Totals
  const totLX = ML+295, totRX = ML+CW-4;
  const totRow = (label, value, [lr,lg,lb]=[0.38,0.40,0.44], bold=false) => {
    streams.push(text(totLX, Y, label, bold?"/F2":"/F1", 9, lr, lg, lb));
    streams.push(textR(totRX, Y, value, bold?"/F2":"/F1", 9, 0.10, 0.12, 0.16));
    Y -= 16;
  };

  totRow("Subtotal", `Rs. ${fmt(mock.subtotal)}`);
  if (mock.discountRupees > 0) totRow("Discount", `- Rs. ${fmt(mock.discountRupees)}`, [0.04, 0.55, 0.30]);
  totRow("Taxable Amount", `Rs. ${fmt(mock.taxableAmount)}`);

  if (mock.taxType === "CGST_SGST") {
    totRow("CGST (2.5%)", `Rs. ${fmt(mock.cgst)}`);
    totRow("SGST (2.5%)", `Rs. ${fmt(mock.sgst)}`);
  } else {
    totRow("IGST (5%)", `Rs. ${fmt(mock.igst)}`);
  }
  if (mock.shipping > 0) totRow("Shipping", `Rs. ${fmt(mock.shipping)}`);

  Y -= 4;
  streams.push(line(totLX, Y, ML+CW, Y, 0.05, 0.50, 0.44, 0.8));
  Y -= 14;

  const gtW = CW-(totLX-10-ML);
  streams.push(rect(totLX-10, Y-10, gtW, 28, 0.10, 0.12, 0.16));
  streams.push(text(totLX, Y+3, "GRAND TOTAL", "/F2", 11, 1, 1, 1));
  streams.push(textR(totRX, Y+3, `Rs. ${fmt(mock.grandTotal)}`, "/F2", 13, 0.95, 0.80, 0.35));
  Y -= 32;

  // Amount in words
  streams.push(rect(ML, Y-8, CW, 20, 0.94, 0.96, 0.96));
  streams.push(text(ML+8, Y+2, `Amount in words: ${mock.amountInWords}`, "/F1", 8, 0.10, 0.12, 0.16));
  Y -= 24;

  // Payment info
  streams.push(rect(ML, Y-7, 160, 24, 0.04, 0.55, 0.35));
  streams.push(text(ML+10, Y+1, "STATUS: PAID", "/F2", 9, 1, 1, 1));
  streams.push(text(ML+172, Y+1, `Method: ${mock.paymentMethod}  |  Ref: ${mock.paymentId.substring(0,22)}`, "/F1", 8, 0.04, 0.55, 0.35));
  Y -= 28;

  // Terms
  Y -= 10;
  streams.push(text(ML, Y, "TERMS & CONDITIONS", "/F2", 7.5, 0.05, 0.50, 0.44)); Y -= 12;
  [
    "1. This is a computer-generated GST tax invoice. No physical signature required.",
    "2. GSTIN: 09AAMCC7044F1ZI | Supplier State: Uttar Pradesh (09) | HSN: 6302",
    "3. For support: contact@closetrush.in | closetrush.in | it's not my problem anymore",
    "4. NOTE: This is a SAMPLE invoice generated for development preview only.",
  ].forEach(t => { streams.push(text(ML, Y, t, "/F1", 7.5, 0.44, 0.46, 0.50)); Y -= 11; });

  // Footer
  streams.push(rect(0, 0, W, 52, 0.10, 0.12, 0.16));
  streams.push(rect(0, 51, W, 3, 0.05, 0.50, 0.44));
  streams.push(text(ML, 34, "ClosetRush — it's not my problem anymore", "/F2", 9, 1, 1, 1));
  streams.push(text(ML, 22, "contact@closetrush.in  |  closetrush.in  |  GSTIN: 09AAMCC7044F1ZI  |  HSN: 6302", "/F1", 7.5, 0.60, 0.70, 0.70));
  streams.push(text(ML, 11, "GST-exclusive pricing. 5% GST added on taxable amount. Subject to verification of registration details.", "/F1", 6.5, 0.48, 0.55, 0.55));

  // Assemble PDF
  const content = streams.join("");
  const streamBytes = Buffer.byteLength(content, "binary");
  const objs = []; const offsets = []; let pdf = "%PDF-1.4\n";
  const addObj = (c) => {
    offsets.push(Buffer.byteLength(pdf, "binary"));
    const n = objs.length+1;
    const s = `${n} 0 obj\n${c}\nendobj\n`;
    objs.push(s); pdf += s; return n;
  };
  addObj("<< /Type /Catalog /Pages 2 0 R >>");
  addObj("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> ${brandLogo ? "/XObject << /Im1 7 0 R >>" : ""} >> /Contents 4 0 R >>`);
  addObj(`<< /Length ${streamBytes} >>\nstream\n${content}\nendstream`);
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  if (brandLogo) addObj(`<< /Type /XObject /Subtype /Image /Width ${brandLogo.width} /Height ${brandLogo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${brandLogo.data.length} >>\nstream\n${brandLogo.data.toString("binary")}\nendstream`);

  const xrefOff = Buffer.byteLength(pdf, "binary");
  let xref = `xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;
  offsets.forEach(o => { xref += `${String(o).padStart(10,"0")} 00000 n \n`; });
  pdf += xref + `trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xrefOff}\n%%EOF\n`;

  return new Response(Buffer.from(pdf, "binary"), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="GST_Sample_Invoice_DEV.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
