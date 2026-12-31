"use client";

import React, { useState } from "react";

const money = (value) => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "₹0.00";
  return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDateTime = (date) => {
  if (!date) return { date: "—", time: "—" };
  const d = new Date(date);
  if (isNaN(d.getTime())) return { date: "—", time: "—" };
  return {
    date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }),
  };
};

export default function ReceiptPrinter({
  orderId,
  invoice,
  items = [],
  total,
  gstBreakdown = null,
  userName,
  deliveryAddress,
  phone,
  paymentMethod,
  paymentStatus,
  razorpayPaymentId,
  orderDate,
}) {
  const [torn, setTorn] = useState(false);

  const { date: orderDateStr, time: orderTimeStr } = formatDateTime(orderDate || new Date());

  const subtotal    = gstBreakdown?.subtotalRupees    ?? Number(total ?? 0);
  const discount    = gstBreakdown?.discountRupees    ?? 0;
  const taxable     = gstBreakdown?.taxableAmountRupees ?? subtotal - discount;
  const taxType     = gstBreakdown?.taxType           ?? "IGST";
  const cgst        = gstBreakdown?.cgstRupees        ?? 0;
  const sgst        = gstBreakdown?.sgstRupees        ?? 0;
  const igst        = gstBreakdown?.igstRupees        ?? 0;
  const gstTotal    = gstBreakdown?.gstRupees         ?? 0;
  const shipping    = gstBreakdown?.shippingRupees    ?? 0;
  const grandTotal  = gstBreakdown?.totalRupees       ?? Number(total ?? 0);
  const gstin       = gstBreakdown?.supplierGSTIN     ?? "09AAMCC7044F1ZI";
  // Rate labels — always exactly 2.5% for CGST/SGST, 5% for IGST
  const cgstRate    = gstBreakdown?.cgstRatePercent   ?? 2.5;
  const sgstRate    = gstBreakdown?.sgstRatePercent   ?? 2.5;
  const igstRate    = gstBreakdown?.igstRatePercent   ?? 5;

  const payRef = razorpayPaymentId
    ? String(razorpayPaymentId).substring(0, 20) + (String(razorpayPaymentId).length > 20 ? "…" : "")
    : "—";

  return (
    <div className="cr-printer-wrap">
      {/* ── The printer machine ── */}
      <div className="cr-printer">
        <div className="cr-printer-screen">
          <div>
            <small>AMOUNT PAID</small>
            <strong>{money(grandTotal)}</strong>
          </div>
          <span className="cr-printer-status">
            <i /> PAID
          </span>
        </div>
        <div className="cr-printer-brand">CLOSETRUSH</div>
        <div className="cr-printer-slot" />
      </div>

      {/* ── Paper feed ── */}
      <div className="cr-paper-feed">
        <div className={`cr-paper ${torn ? "cr-torn" : ""}`}>

          {/* Store header */}
          <div className="cr-center cr-bold" style={{ fontSize: "16px", letterSpacing: "2px" }}>
            CLOSETRUSH
          </div>
          <div className="cr-center" style={{ fontSize: "9px", marginBottom: "2px" }}>
            it&apos;s not my problem anymore
          </div>
          <div className="cr-center" style={{ fontSize: "8px", color: "#555" }}>
            GSTIN: {gstin}
          </div>
          <div className="cr-center" style={{ fontSize: "8px", color: "#555", marginBottom: "4px" }}>
            closetrush.in
          </div>

          <div className="cr-dash" />

          {/* Payment success */}
          <div className="cr-center cr-bold" style={{ fontSize: "11px", letterSpacing: "1px", marginBottom: "4px" }}>
            ✓ PAYMENT SUCCESSFUL
          </div>

          <div className="cr-dash" />

          {/* Order info */}
          <div className="cr-row">
            <span className="cr-label">Order ID</span>
            <span className="cr-value">{orderId || "—"}</span>
          </div>
          {invoice && (
            <div className="cr-row">
              <span className="cr-label">Invoice No.</span>
              <span className="cr-value">{invoice}</span>
            </div>
          )}
          <div className="cr-row">
            <span className="cr-label">Order Date</span>
            <span className="cr-value">{orderDateStr}</span>
          </div>
          <div className="cr-row">
            <span className="cr-label">Order Time</span>
            <span className="cr-value">{orderTimeStr}</span>
          </div>

          <div className="cr-dash" />

          {/* Customer details */}
          <div className="cr-section-title">CUSTOMER DETAILS</div>
          {userName && (
            <div className="cr-row">
              <span className="cr-label">Name</span>
              <span className="cr-value">{userName}</span>
            </div>
          )}
          {phone && (
            <div className="cr-row">
              <span className="cr-label">Mobile</span>
              <span className="cr-value">{phone}</span>
            </div>
          )}
          {deliveryAddress && (
            <div className="cr-address-block">
              <span className="cr-label">Delivery</span>
              <span className="cr-value cr-wrap">{deliveryAddress}</span>
            </div>
          )}

          <div className="cr-dash" />

          {/* Item details */}
          <div className="cr-section-title">ITEM DETAILS</div>
          {items.map((item, index) => (
            <div className="cr-item-block" key={item.key || index}>
              <div className="cr-item-name">{item.product?.name || item.productName || "Product"}</div>
              <div className="cr-item-meta">
                {item.sizeId && <span>Size: {String(item.sizeId).toUpperCase()}</span>}
                <span>Qty: {item.qty || 1}</span>
                <span>@ {money(item.product?.price ?? item.unitPriceRupees ?? 0)}</span>
              </div>
              <div className="cr-row" style={{ marginTop: "2px" }}>
                <span />
                <span className="cr-value">{money((item.product?.price ?? item.unitPriceRupees ?? 0) * (item.qty || 1))}</span>
              </div>
            </div>
          ))}

          <div className="cr-dash" />

          {/* Payment breakdown */}
          <div className="cr-section-title">PAYMENT BREAKDOWN</div>
          <div className="cr-row">
            <span className="cr-label">Subtotal</span>
            <span className="cr-value">{money(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="cr-row">
              <span className="cr-label">Coupon Discount</span>
              <span className="cr-value">-{money(discount)}</span>
            </div>
          )}
          {(discount > 0 || gstBreakdown) && (
            <div className="cr-row">
              <span className="cr-label">Taxable Amount</span>
              <span className="cr-value">{money(taxable)}</span>
            </div>
          )}
          {taxType === "CGST_SGST" ? (
            <>
              <div className="cr-row">
                <span className="cr-label">CGST ({cgstRate}%)</span>
                <span className="cr-value">{money(cgst)}</span>
              </div>
              <div className="cr-row">
                <span className="cr-label">SGST ({sgstRate}%)</span>
                <span className="cr-value">{money(sgst)}</span>
              </div>
            </>
          ) : (
            <div className="cr-row">
              <span className="cr-label">IGST ({igstRate}%)</span>
              <span className="cr-value">{money(igst || gstTotal)}</span>
            </div>
          )}
          {gstTotal > 0 && taxType === "CGST_SGST" && (
            <div className="cr-row">
              <span className="cr-label">Total GST</span>
              <span className="cr-value">{money(gstTotal)}</span>
            </div>
          )}
          <div className="cr-row">
            <span className="cr-label">Shipping</span>
            <span className="cr-value">{shipping > 0 ? money(shipping) : "FREE"}</span>
          </div>

          <div className="cr-dash" />

          {/* Grand total */}
          <div className="cr-total-row">
            <span>TOTAL PAID</span>
            <span>{money(grandTotal)}</span>
          </div>

          <div className="cr-dash" />

          {/* Payment info */}
          <div className="cr-section-title">PAYMENT INFO</div>
          <div className="cr-row">
            <span className="cr-label">Status</span>
            <span className="cr-value cr-bold">{paymentStatus || "PAID"}</span>
          </div>
          {paymentMethod && (
            <div className="cr-row">
              <span className="cr-label">Method</span>
              <span className="cr-value">{String(paymentMethod).toUpperCase()}</span>
            </div>
          )}
          {razorpayPaymentId && (
            <div className="cr-row">
              <span className="cr-label">Ref</span>
              <span className="cr-value" style={{ fontSize: "8px" }}>{payRef}</span>
            </div>
          )}

          {/* Barcode decoration */}
          <div className="cr-barcode" aria-hidden="true" />

          <div className="cr-dash" />

          {/* Footer */}
          <div className="cr-center" style={{ marginTop: "6px" }}>
            Thank you for shopping with ClosetRush!
          </div>
          <div className="cr-center" style={{ color: "#555", fontSize: "9px", marginTop: "3px" }}>
            Your space. Your rules.
          </div>
          <div className="cr-center" style={{ color: "#555", fontSize: "8px", marginBottom: "6px" }}>
            closetrush.in
          </div>

        </div>{/* end cr-paper */}
      </div>

      <button
        type="button"
        className="cr-tear-button"
        disabled={torn}
        onClick={() => setTorn(true)}
      >
        {torn ? "Receipt collected ✓" : "Tear receipt"}
      </button>

      <style jsx>{`
        .cr-printer-wrap {
          width: 100%;
          max-width: 340px;
          margin: 24px auto;
          text-align: left;
        }
        .cr-printer {
          position: relative;
          z-index: 2;
          padding: 18px 18px 24px;
          border-radius: 24px;
          background: linear-gradient(160deg, #16464c, #032026 65%);
          box-shadow: inset 0 1px 1px #ffffff35, 0 12px 28px #03202630;
        }
        .cr-printer-screen {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px;
          border-radius: 14px;
          background: #0d1518;
          box-shadow: inset 0 3px 8px #0008;
        }
        .cr-printer-screen small {
          display: block;
          font-size: 10px;
          letter-spacing: 1.5px;
          color: #a4c4c3;
        }
        .cr-printer-screen strong {
          display: block;
          color: #05d4b5;
          font-size: 26px;
          margin-top: 5px;
        }
        .cr-printer-status {
          color: #05d4b5;
          font-size: 10px;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .cr-printer-status i {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #05d4b5;
          box-shadow: 0 0 10px #05d4b5;
        }
        .cr-printer-brand {
          text-align: center;
          color: #faf9f6;
          font-size: 10px;
          letter-spacing: 4px;
          margin: 15px 0;
        }
        .cr-printer-slot {
          height: 9px;
          background: #000;
          border-radius: 10px;
          box-shadow: 0 1px 1px #ffffff30;
        }
        .cr-paper-feed {
          position: relative;
          overflow: hidden;
          margin: -10px 23px 0;
          padding-bottom: 18px;
        }
        .cr-paper {
          background: linear-gradient(180deg, #eee9df, #fffdf8 15%, #faf9f6);
          color: #0d1518;
          padding: 20px 14px 16px;
          font-family: 'Courier New', Courier, monospace;
          font-size: 10px;
          line-height: 1.65;
          overflow-wrap: anywhere;
          box-shadow: 0 8px 15px #00000018;
          animation: cr-print 2.5s steps(28) both;
          transition: transform 0.5s ease;
        }
        .cr-center {
          text-align: center;
        }
        .cr-bold {
          font-weight: 700;
        }
        .cr-dash {
          border: none;
          border-top: 1px dashed #9c9c9c;
          margin: 8px 0;
        }
        .cr-section-title {
          font-size: 8px;
          font-weight: 700;
          letter-spacing: 1.5px;
          color: #444;
          margin: 4px 0 3px;
          text-transform: uppercase;
        }
        .cr-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 4px;
          margin: 1px 0;
        }
        .cr-label {
          color: #444;
          flex-shrink: 0;
          max-width: 55%;
        }
        .cr-value {
          text-align: right;
          font-weight: 600;
          word-break: break-all;
        }
        .cr-wrap {
          text-align: right;
          word-break: break-word;
          max-width: 60%;
          line-height: 1.4;
        }
        .cr-address-block {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 4px;
          margin: 1px 0;
        }
        .cr-item-block {
          margin: 4px 0;
          padding-bottom: 4px;
          border-bottom: 1px dotted #ccc;
        }
        .cr-item-name {
          font-weight: 700;
          font-size: 10px;
        }
        .cr-item-meta {
          color: #555;
          font-size: 9px;
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .cr-total-row {
          display: flex;
          justify-content: space-between;
          font-size: 14px;
          font-weight: 900;
          letter-spacing: 0.5px;
          margin: 4px 0;
        }
        .cr-barcode {
          height: 28px;
          width: 80%;
          margin: 12px auto 8px;
          background: repeating-linear-gradient(
            90deg,
            #032026 0px 2px,
            transparent 2px 4px,
            #032026 4px 5px,
            transparent 5px 8px,
            #032026 8px 11px,
            transparent 11px 13px
          );
        }
        .cr-torn {
          transform: translateY(14px) rotate(-1.5deg);
        }
        .cr-tear-button {
          width: 100%;
          padding: 12px;
          border: 1px solid #032026;
          border-radius: 10px;
          color: #032026;
          background: transparent;
          font-size: 13px;
          cursor: pointer;
          animation: cr-appear 2.8s both;
          font-family: inherit;
        }
        .cr-tear-button:disabled {
          opacity: 0.6;
          cursor: default;
        }
        @keyframes cr-print {
          from { clip-path: inset(0 0 100% 0); translate: 0 -100%; }
          to   { clip-path: inset(0 0 0 0);    translate: 0 0; }
        }
        @keyframes cr-appear {
          0%, 92% { opacity: 0; visibility: hidden; }
          100%     { opacity: 1; visibility: visible; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cr-paper, .cr-tear-button { animation: none; transition: none; }
        }
      `}</style>
    </div>
  );
}
