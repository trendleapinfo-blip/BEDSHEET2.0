"use client";

/**
 * DEV-ONLY GST Preview Page
 * Route: /dev-preview
 *
 * Shows animated receipt + PDF invoice link using mock order data.
 * BLOCKED in production via NEXT_PUBLIC_DEV_PREVIEW_ENABLED !== "true"
 * and NODE_ENV check on the API route.
 *
 * Usage:
 *   1. Set NEXT_PUBLIC_DEV_PREVIEW_ENABLED=true in .env.local
 *   2. npm run dev
 *   3. Visit http://localhost:3000/dev-preview
 */

import { useEffect, useState } from "react";
import ReceiptPrinter from "@/app/components/shop/ReceiptPrinter";

const MOCK_IGST = {
  orderId:  "BSINPUR-PREVIEW001",
  invoice:  "CR-2025-000001",
  orderDate: new Date().toISOString(),
  userName: "Priya Sharma",
  phone: "9876543210",
  deliveryAddress: "Flat 4B, Prestige Heights, MG Road, Bengaluru, Karnataka - 560001",
  paymentMethod: "upi",
  paymentStatus: "PAID",
  razorpayPaymentId: "pay_PreviewTestIGST123456",
  items: [
    { key: "prod-anime-001__single", product: { name: "Luffy Anime Bedsheet Set", price: 499 }, sizeId: "single", qty: 1 },
  ],
  total: 523.95,
  gstBreakdown: {
    subtotalRupees:      499,
    discountRupees:      0,
    taxableAmountRupees: 499,
    taxType:             "IGST",
    gstRatePercent:      5,
    cgstRatePercent:     0,
    sgstRatePercent:     0,
    igstRatePercent:     5,
    gstRupees:           24.95,
    cgstRupees:          0,
    sgstRupees:          0,
    igstRupees:          24.95,
    shippingRupees:      0,
    totalRupees:         523.95,
    supplierGSTIN:       "09AAMCC7044F1ZI",
    placeOfSupply:       "Karnataka",
  },
};

const MOCK_CGST_SGST = {
  orderId:  "BSINPUR-PREVIEW002",
  invoice:  "CR-2025-000002",
  orderDate: new Date().toISOString(),
  userName: "Amit Kumar",
  phone: "9988776655",
  deliveryAddress: "H-12, Sector 63, Noida, Uttar Pradesh - 201301",
  paymentMethod: "card",
  paymentStatus: "PAID",
  razorpayPaymentId: "pay_PreviewTestCGST987654",
  items: [
    { key: "prod-anime-001__single", product: { name: "Luffy Anime Bedsheet Set", price: 499 }, sizeId: "single", qty: 1 },
    { key: "prod-anime-001__double", product: { name: "Classic Minimal Bedsheet Set", price: 999 }, sizeId: "double", qty: 2 },
  ],
  total: 2602.65,
  gstBreakdown: {
    subtotalRupees:      2497,
    discountRupees:      100,
    taxableAmountRupees: 2397,
    taxType:             "CGST_SGST",
    gstRatePercent:      5,
    cgstRatePercent:     2.5,
    sgstRatePercent:     2.5,
    igstRatePercent:     0,
    gstRupees:           119.85,
    cgstRupees:          59.92,
    sgstRupees:          59.93,
    igstRupees:          0,
    shippingRupees:      0,
    totalRupees:         2516.85,
    supplierGSTIN:       "09AAMCC7044F1ZI",
    placeOfSupply:       "Uttar Pradesh",
  },
};

export default function DevPreviewPage() {
  const [allowed, setAllowed] = useState(false);
  const [scenario, setScenario] = useState("igst");

  useEffect(() => {
    // Block in production
    if (process.env.NEXT_PUBLIC_DEV_PREVIEW_ENABLED !== "true") {
      setAllowed(false);
    } else {
      setAllowed(true);
    }
  }, []);

  if (!allowed) {
    return (
      <main style={{ padding: "3rem", fontFamily: "monospace", textAlign: "center" }}>
        <h1 style={{ color: "#c00" }}>Preview not available</h1>
        <p>Set <code>NEXT_PUBLIC_DEV_PREVIEW_ENABLED=true</code> in <code>.env.local</code> and restart the dev server.</p>
        <p style={{ marginTop: "1rem", color: "#666" }}>This page is disabled in production.</p>
      </main>
    );
  }

  const mock = scenario === "igst" ? MOCK_IGST : MOCK_CGST_SGST;

  return (
    <main style={{ background: "#f0f0ea", minHeight: "100vh", padding: "2rem 1rem" }}>
      <div style={{ maxWidth: 480, margin: "0 auto" }}>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: "1.5rem", marginBottom: "0.25rem" }}>
          GST Dev Preview
        </h1>
        <p style={{ color: "#666", fontSize: "0.875rem", marginBottom: "1.5rem" }}>
          Development only — no real payment data shown.
        </p>

        {/* Scenario switcher */}
        <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
          <button
            onClick={() => setScenario("igst")}
            style={{
              padding: "0.5rem 1.25rem", fontWeight: 700, cursor: "pointer", border: "2px solid #032026",
              background: scenario === "igst" ? "#032026" : "transparent",
              color: scenario === "igst" ? "#fff" : "#032026", borderRadius: 6,
            }}
          >
            IGST (₹499, Karnataka)
          </button>
          <button
            onClick={() => setScenario("cgst")}
            style={{
              padding: "0.5rem 1.25rem", fontWeight: 700, cursor: "pointer", border: "2px solid #032026",
              background: scenario === "cgst" ? "#032026" : "transparent",
              color: scenario === "cgst" ? "#fff" : "#032026", borderRadius: 6,
            }}
          >
            CGST+SGST (₹2497−₹100, UP)
          </button>
        </div>

        {/* Numbers summary */}
        <div style={{ background: "#fff", border: "1px solid #ddd", borderRadius: 8, padding: "1rem", marginBottom: "1.5rem", fontSize: "0.8125rem", fontFamily: "monospace" }}>
          <div style={{ fontWeight: 700, marginBottom: "0.5rem", fontSize: "0.875rem" }}>Expected values</div>
          <div>Subtotal: ₹{mock.gstBreakdown.subtotalRupees.toFixed(2)}</div>
          {mock.gstBreakdown.discountRupees > 0 && <div>Discount: −₹{mock.gstBreakdown.discountRupees.toFixed(2)}</div>}
          <div>Taxable: ₹{mock.gstBreakdown.taxableAmountRupees.toFixed(2)}</div>
          {mock.gstBreakdown.taxType === "CGST_SGST" ? (
            <>
              <div>CGST (2.5%): ₹{mock.gstBreakdown.cgstRupees.toFixed(2)}</div>
              <div>SGST (2.5%): ₹{mock.gstBreakdown.sgstRupees.toFixed(2)}</div>
            </>
          ) : (
            <div>IGST (5%): ₹{mock.gstBreakdown.igstRupees.toFixed(2)}</div>
          )}
          <div style={{ fontWeight: 700, borderTop: "1px dashed #ccc", marginTop: "0.375rem", paddingTop: "0.375rem" }}>
            Total: ₹{mock.gstBreakdown.totalRupees.toFixed(2)}
          </div>
          <div style={{ color: mock.gstBreakdown.cgstRupees + mock.gstBreakdown.sgstRupees + mock.gstBreakdown.igstRupees === mock.gstBreakdown.gstRupees ? "green" : "red", marginTop: "0.25rem" }}>
            GST sum check: {mock.gstBreakdown.cgstRupees + mock.gstBreakdown.sgstRupees + mock.gstBreakdown.igstRupees === mock.gstBreakdown.gstRupees ? "✓ PASS" : "✗ FAIL"}
          </div>
          <div style={{ color: (mock.gstBreakdown.taxableAmountRupees + mock.gstBreakdown.gstRupees + mock.gstBreakdown.shippingRupees).toFixed(2) === mock.gstBreakdown.totalRupees.toFixed(2) ? "green" : "orange", marginTop: "0.125rem" }}>
            Total reconciliation: {(mock.gstBreakdown.taxableAmountRupees + mock.gstBreakdown.gstRupees).toFixed(2)} = {mock.gstBreakdown.totalRupees.toFixed(2)} {(mock.gstBreakdown.taxableAmountRupees + mock.gstBreakdown.gstRupees).toFixed(2) === mock.gstBreakdown.totalRupees.toFixed(2) ? "✓" : "⚠ rounding adj"}
          </div>
        </div>

        {/* PDF invoice link */}
        <div style={{ background: "#fff", border: "1px solid #ddd", borderRadius: 8, padding: "1rem", marginBottom: "1.5rem", fontSize: "0.875rem" }}>
          <div style={{ fontWeight: 700, marginBottom: "0.5rem" }}>PDF Invoice</div>
          <p style={{ color: "#666", marginBottom: "0.75rem", fontSize: "0.8125rem" }}>
            Downloads the latest order invoice PDF via the authenticated API. Sign in first, then use an actual order ID.
          </p>
          <a
            href="/api/dev-preview/invoice-sample"
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-block", padding: "0.5rem 1.25rem", background: "#032026",
              color: "#fff", textDecoration: "none", borderRadius: 6, fontWeight: 700, fontSize: "0.8125rem",
            }}
          >
            Download Sample PDF →
          </a>
          <p style={{ color: "#999", fontSize: "0.75rem", marginTop: "0.5rem" }}>
            Requires NEXT_PUBLIC_DEV_PREVIEW_ENABLED=true and admin/user session.
          </p>
        </div>

        {/* Animated receipt */}
        <div style={{ marginBottom: "0.5rem", fontWeight: 700, fontSize: "0.875rem" }}>
          Animated Receipt — {scenario === "igst" ? "IGST (inter-state)" : "CGST+SGST (intra-UP)"}
        </div>
        <ReceiptPrinter
          key={scenario}
          orderId={mock.orderId}
          invoice={mock.invoice}
          items={mock.items}
          total={mock.total}
          gstBreakdown={mock.gstBreakdown}
          userName={mock.userName}
          deliveryAddress={mock.deliveryAddress}
          phone={mock.phone}
          paymentMethod={mock.paymentMethod}
          paymentStatus={mock.paymentStatus}
          razorpayPaymentId={mock.razorpayPaymentId}
          orderDate={mock.orderDate}
        />

        <p style={{ textAlign: "center", fontSize: "0.75rem", color: "#999", marginTop: "1rem" }}>
          DEV PREVIEW — not visible in production
        </p>
      </div>
    </main>
  );
}
