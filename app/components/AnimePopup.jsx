"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";

const SESSION_KEY = "cr_anime_popup_seen";

// Image yahan se change karna
const PHOTO = "/products/luffy.png";

export default function AnimePopup() {
  const dialog = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
    } catch {}

    const timer = setTimeout(() => {
      setVisible(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) return;

    const panel = dialog.current;
    panel.showModal();

    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      panel.close();
    };
  }, [visible]);

  function close() {
    dialog.current?.close();
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <dialog
      ref={dialog}
      className="anime-popup"
      aria-labelledby="anime-popup-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <style>{`
        dialog.anime-popup {
          position: fixed;
          inset: 0;
          margin: auto;
          padding: 0;
          width: min(90vw, 360px);
          max-width: none;
          max-height: 90dvh;
          border: none;
          border-radius: 16px;
          overflow: hidden;
          background: #F7F3E9;
          color: #191915;
          box-shadow: 0 25px 80px rgba(0,0,0,0.4);
        }

        .anime-popup::backdrop {
          background: rgba(3, 20, 25, 0.65);
          backdrop-filter: blur(5px);
        }

        .anime-popup .popup-content {
          max-height: 90dvh;
          overflow-y: auto;
          overscroll-behavior: contain;
        }

        .anime-popup .popup-close {
          position: absolute;
          top: 12px;
          right: 12px;
          z-index: 10;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: #FFFFFF;
          color: #111111;
          border: 2px solid #191915;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          box-shadow: 0 3px 12px rgba(0,0,0,0.25);
          transition: all 0.2s ease;
        }

        .anime-popup .popup-close:hover {
          background: #E63B25;
          color: white;
          transform: rotate(90deg);
        }

        .anime-popup .popup-image {
          width: 100%;
          height: clamp(130px, 26vh, 190px);
          object-fit: cover;
          object-position: center 65%;
          display: block;
        }

        .anime-popup .popup-body {
          padding: 20px;
          text-align: center;
        }

        .anime-popup .popup-label {
          display: inline-block;
          font-family: 'General Sans', sans-serif;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.18em;
          color: #BC301C;
          text-transform: uppercase;
          margin-bottom: 8px;
        }

        .anime-popup .popup-title {
          font-family: 'Clash Display', sans-serif;
          font-size: clamp(26px, 7vw, 34px);
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.05;
          color: #191915;
          margin: 0;
        }

        .anime-popup .popup-title span {
          color: #E63B25;
        }

        .anime-popup .popup-description {
          font-family: 'General Sans', sans-serif;
          font-size: 14px;
          color: #5A594F;
          line-height: 1.5;
          margin: 10px 0 18px;
        }

        .anime-popup .popup-cta {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          box-sizing: border-box;
          padding: 14px 16px;
          border-radius: 8px;
          background: #191915;
          color: #FFFFFF;
          font-family: 'General Sans', sans-serif;
          font-size: 15px;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.2s ease;
        }

        .anime-popup .popup-cta:hover {
          background: #BC301C;
        }

        .anime-popup :focus-visible {
          outline: 3px solid #008574;
          outline-offset: 3px;
        }

        @media (max-width: 480px) {
          dialog.anime-popup {
            width: min(88vw, 330px);
          }

          .anime-popup .popup-image {
            height: 165px;
          }

          .anime-popup .popup-body {
            padding: 18px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .anime-popup .popup-close,
          .anime-popup .popup-cta {
            transition: none;
          }

          .anime-popup .popup-close:hover {
            transform: none;
          }
        }
      `}</style>

      {/* Close Button */}
      <button
        type="button"
        className="popup-close"
        onClick={close}
        aria-label="Close popup"
      >
        <X size={24} strokeWidth={2.5} aria-hidden="true" />
      </button>

      <div className="popup-content">

        {/* Product Image */}
        <img
          src={PHOTO}
          alt="Luffy Anime Bedsheet Set"
          className="popup-image"
          loading="eager"
          decoding="async"
        />

        {/* Content */}
        <div className="popup-body">

          <span className="popup-label">
            Exclusive Collection
          </span>

          <h2
            id="anime-popup-title"
            className="popup-title"
          >
            THE <span>ANIME</span> EDIT
          </h2>

          <p className="popup-description">
            Your favourite worlds. Your personal space.
          </p>

          <Link
            href="/anime-edit"
            className="popup-cta"
            onClick={close}
          >
            Explore the Anime Edit
            <ArrowUpRight size={19} aria-hidden="true" />
          </Link>

        </div>
      </div>
    </dialog> 
  );
}