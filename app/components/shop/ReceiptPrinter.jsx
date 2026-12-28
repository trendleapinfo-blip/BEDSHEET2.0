
"use client";

import React, { useState } from "react";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(Number(value));

export default function ReceiptPrinter({
  orderId,
  invoice,
  items = [],
  total,
}) {
  const [torn, setTorn] = useState(false);

  return (
    <div className="cr-printer-wrap">
      <div className="cr-printer">
        <div className="cr-printer-screen">
          <div>
            <small>AMOUNT PAID</small>
            <strong>{money(total)}</strong>
          </div>

          <span className="cr-printer-status">
            <i /> PAID
          </span>
        </div>

        <div className="cr-printer-brand">
          CLOSETRUSH
        </div>

        <div className="cr-printer-slot" />
      </div>

      <div className="cr-paper-feed">
        <div className={`cr-paper ${torn ? "cr-torn" : ""}`}>
          <h2>ClosetRush.</h2>
          <p className="cr-paper-center">
            Thank you for shopping with us.
          </p>

          <hr />

          <p>Order: {orderId}</p>
          {invoice && <p>Invoice: {invoice}</p>}

          <hr />

          {items.map((item, index) => (
            <div
              className="cr-receipt-item"
              key={item.key || index}
            >
              <div>
                <strong>{item.product?.name}</strong>
                <small>
                  {item.sizeId} / Qty {item.qty}
                </small>
              </div>
              <span>
                {money(item.product?.price * item.qty)}
              </span>
            </div>
          ))}

          <hr />

          <div className="cr-receipt-total">
            <strong>Total Paid</strong>
            <strong>{money(total)}</strong>
          </div>

          <div className="cr-barcode" aria-hidden="true" />

          <p className="cr-paper-center">
            It's not my problem anymore.
          </p>

          <p className="cr-paper-center">
            PAYMENT RECEIPT
          </p>
        </div>
      </div>

      <button
        type="button"
        className="cr-tear-button"
        disabled={torn}
        onClick={() => setTorn(true)}
      >
        {torn ? "Receipt collected" : "Tear receipt"}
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
          background: linear-gradient(
            160deg,
            #16464c,
            #032026 65%
          );
          box-shadow:
            inset 0 1px 1px #ffffff35,
            0 12px 28px #03202630;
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
          background: linear-gradient(
            180deg,
            #eee9df,
            #fffdf8 15%,
            #faf9f6
          );
          color: #0d1518;
          padding: 24px 16px;
          font-family: monospace;
          font-size: 11px;
          line-height: 1.7;
          overflow-wrap: anywhere;
          box-shadow: 0 8px 15px #00000018;
          animation: cr-print 2.3s steps(24) both;
          transition: transform 0.5s ease;
        }

        .cr-paper h2 {
          font-size: 25px;
          font-weight: 800;
          text-align: center;
          margin-bottom: 6px;
        }

        .cr-paper-center {
          text-align: center;
          font-size: 10px;
        }

        .cr-paper hr {
          border: none;
          border-top: 1px dashed #9c9c9c;
          margin: 13px 0;
        }

        .cr-receipt-item {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 10px;
          margin-bottom: 10px;
        }

        .cr-receipt-item small {
          display: block;
          color: #666;
          text-transform: capitalize;
        }

        .cr-receipt-item span {
          white-space: nowrap;
        }

        .cr-receipt-total {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          font-size: 15px;
        }

        .cr-barcode {
          height: 32px;
          width: 85%;
          margin: 20px auto 10px;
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
          transform: translateY(12px) rotate(-2deg);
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
          animation: cr-appear 2.5s both;
        }

        .cr-tear-button:disabled {
          opacity: 0.6;
          cursor: default;
        }

        @keyframes cr-print {
          from {
            clip-path: inset(0 0 100% 0);
            translate: 0 -100%;
          }
          to {
            clip-path: inset(0 0 0 0);
            translate: 0 0;
          }
        }

        @keyframes cr-appear {
          0%, 90% {
            opacity: 0;
            visibility: hidden;
          }
          100% {
            opacity: 1;
            visibility: visible;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cr-paper,
          .cr-tear-button {
            animation: none;
            transition: none;
          }
        }
      `}</style>
    </div>
  );
}
