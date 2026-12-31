"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ArrowUp } from "lucide-react";
import { useShopping } from "../components/shop/ShoppingProvider";
import s from "./anime.module.css";

const number = new Intl.NumberFormat("en-IN");
const formatPrice = amount => "₹" + number.format(amount);
const indexLabel = n => String(n).padStart(2, "0");

// Match Shop's purchase rules. The provider supplies the admin price and stock.
function canShop(item) {
  return item?.available === true && !item.isComingSoon &&
    Number.isFinite(item.price) && item.price > 0;
}

function productLink(item) {
  return "/shop?open=" + encodeURIComponent(item.id);
}

function Price({ item }) {
  if (!canShop(item)) {
    return <span className={s.status}>{item.isComingSoon ? "Coming soon" : "Currently unavailable"}</span>;
  }
  return (
    <span className={s.price}>
      <span className={s.sr}>Selling price </span>
      <strong>{formatPrice(item.price)}</strong>
      {Number.isFinite(item.mrp) && item.mrp > item.price && (
        <><span className={s.sr}> MRP </span><del>{formatPrice(item.mrp)}</del></>
      )}
    </span>
  );
}

// Custom lettering keeps the campaign title consistent at narrow widths.
function Title() {
  return (
    <h1 className={s.title}>
      <span className={s.sr}>The Anime Edit</span>
      <svg aria-hidden="true" viewBox="0 0 526 246" fill="currentColor">
        <g transform="translate(34 6) skewX(-8)" fillRule="evenodd">
          <path d="M0 107 26 0H82L108 107H72L68 87H38L34 107ZM44 62H63L54 19Z"/>
          <path d="M111 107V0H146L181 56V0H214V107H181L144 49V107Z"/>
          <path d="M221 0H256V107H221Z"/>
          <path d="M263 107V0H308L329 54 349 0H394V107H362V48L341 107H317L295 48V107Z"/>
          <path d="M401 0H489V27H435V41H482V65H435V80H489V107H401Z"/>
          <g transform="translate(0 115)" fill="var(--red)">
            <path d="M0 0H96V28H36V43H89V69H36V84H96V112H0Z"/>
            <path d="M103 0H161Q215 0 215 55Q215 112 161 112H103ZM139 29V83H157Q178 83 178 55Q178 29 157 29Z"/>
            <path d="M221 0H259V112H221Z"/>
            <path d="M265 0H371V31H337V112H299V31H265Z"/>
          </g>
        </g>
        <g transform="translate(440 174) rotate(12)">
          <path d="M0 -60Q5 -7 52 -2Q6 3 0 59Q-4 6 -52 2Q-5 -3 0 -60Z"/>
          <path d="M42 -54Q43 -33 61 -32Q43 -31 42 -10Q40 -30 23 -32Q40 -34 42 -54Z"/>
        </g>
      </svg>
    </h1>
  );
}

function Feature({ items, loading }) {
  const [selectedId, setSelectedId] = useState(null);
  const index = Math.max(0, items.findIndex(item => item.id === selectedId));
  const item = items[index];
  const move = delta => setSelectedId(items[(index + delta + items.length) % items.length].id);
  const buyable = canShop(item);
  const Tag = buyable ? Link : "div";

  return (
    <section className={s.feature} aria-label="Featured designs" aria-busy={loading}>
      <div className={s.sun} aria-hidden="true" />
      <div className={s.print}>
        {item ? (
          <Tag className={s.frame} {...(buyable ? { href: productLink(item) } : {})}>
            <div className={s.photo}>
              <img key={item.id} src={item.images[0]} alt={item.name} loading="eager" fetchPriority="high" />
            </div>
            <div className={s.caption} aria-live="polite" aria-atomic="true">
              <span className={s.captionName}>{item.name}</span>
              <Price item={item} />
              {buyable && <ArrowUpRight size={24} aria-hidden="true" />}
            </div>
          </Tag>
        ) : (
          <div className={s.placeholder} role="status">
            {loading ? "Loading the Anime Edit…" : "No designs to show right now."}
          </div>
        )}
      </div>
      {items.length > 1 && (
        <div className={s.controls}>
          <div className={s.progress} aria-hidden="true">
            <span>{indexLabel(index + 1)}</span>
            <div><i style={{ width: ((index + 1) / items.length) * 100 + "%" }} /></div>
            <span>{indexLabel(items.length)}</span>
          </div>
          <button type="button" aria-label="Previous design" onClick={() => move(-1)}><ArrowLeft aria-hidden="true" /></button>
          <button type="button" aria-label="Next design" onClick={() => move(1)}><ArrowRight aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}

function DesignCard({ item }) {
  const buyable = canShop(item);
  const Tag = buyable ? Link : "div";
  return (
    <article className={s.card}>
      <Tag className={s.cardLink} {...(buyable ? { href: productLink(item) } : {})}>
        <div className={s.cover}>
          <img src={item.images[0]} loading="lazy" decoding="async" alt="" />
          {item.isComingSoon ? (
            <span className={s.soon}>Coming soon</span>
          ) : buyable && item.isNew ? <span className={s.new}>New</span> : null}
        </div>
        <h3>{item.name}</h3>
        <div className={s.cardFoot}>
          {item.isComingSoon ? <span className={s.muted}>Available soon</span> : <Price item={item} />}
          {buyable && <span className={s.buy}>View set <ArrowUpRight size={17} aria-hidden="true" /></span>}
        </div>
      </Tag>
    </article>
  );
}

function ExchangeSection() {
  return (
    <section className={s.exchange} aria-labelledby="exchange-heading">
      <div className={s.exchangePhoto}>
        <img
          src="/arika-exchange.png"
          alt="An ARIKA anime bedsheet packed for exchange beside a new checkerboard bedsheet."
          width={1448}
          height={1086}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div>
        <p className={s.kicker}>The ARIKA Exchange Programme</p>
        <h2 id="exchange-heading">One bedsheet out.<br /><em>A new vibe in!</em></h2>
        <p className={s.exchangeCopy}>
          Ready for a new print? Exchange an eligible ARIKA bedsheet and
          get credit towards your next favourite once we verify its condition.
        </p>
        <Link href="/exchange" className={s.cta}>
          Exchange your bedsheet <ArrowUpRight size={21} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

export default function AnimeEditPage() {
  const { catalogueProducts, productsLoading } = useShopping();
  // Derive every price, name and link from the same product as /shop.
  // Array.filter creates a copy, so sorting never mutates the shared cart catalogue.
  const products = (Array.isArray(catalogueProducts) && !productsLoading ? catalogueProducts : [])
    .filter(p => p?.collection === "anime" && p.id && p.images?.[0] &&
      !p.hideFromStorefront && !p.isArchived && (p.isActive !== false || p.isComingSoon))
    .sort((a, b) => Number(canShop(b)) - Number(canShop(a)));
  const firstAvailable = products.find(canShop);

  return (
    <main className={s.page} id="anime-top">
      <nav className={s.nav} aria-label="Anime collection navigation">
       <Link
  href="/"
  className={s.brand}
  style={{
    display: "flex",
    alignItems: "center",
    gap: "12px",
    textDecoration: "none",
  }}
>
  <img
    src="/logo.png"
    alt="ClosetRush"
    style={{
      width: "100px",
      height: "100px",
      objectFit: "contain",
      transform: "scale(2.5)",
    }}
  />

  <span
    style={{
      fontFamily: "Georgia, serif",
      fontSize: "20px",
      fontWeight: 700,
      letterSpacing: "0.8px",
      color: "#032026",
    }}
  >
    CLOSETRUSH
  </span>
</Link>
        <Link href="/shop" className={s.shopLink}>All bedding <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </nav>

      <div className={s.hero}>
        <div className={s.heroInner}>
          <div className={s.intro}>
            {/* <p className={s.kicker}>The collection <span aria-hidden="true" lang="ja">アニメ</span></p> */}
            <Title />
            <p className={s.sub}>Your favourite worlds.{" "}<br />Your personal space.</p>
            {/* <a href="#products" className={s.cta}>Shop the collection <ArrowDown size={21} aria-hidden="true" /></a> */}
          </div>
          <Feature items={products} loading={productsLoading} />
        </div>
      </div>

      <section id="products" tabIndex={-1} className={s.products} aria-labelledby="drop-heading">
        <header className={s.head}>
          <div>
            <p className={s.kicker}>The drop</p>
            <h2 id="drop-heading">Shop the Anime Edit</h2>
          </div>
          {!!products.length && (
            <span className={s.count}>{products.length} {products.length === 1 ? "design" : "designs"}</span>
          )}
        </header>
        {productsLoading ? (
          <p role="status">Loading designs…</p>
        ) : products.length ? (
          <div className={s.grid}>
            {products.map(item => <DesignCard key={item.id} item={item} />)}
          </div>
        ) : (
          <p role="status" className={s.empty}>No Anime designs are showing right now. <Link href="/shop">Browse all bedding</Link></p>
        )}
      </section>

      <ExchangeSection />
      <footer className={s.closing}>
        <div className={s.endRow}>
          <h2>Your bed.<br /><em>Your world.</em></h2>
          <Link href={firstAvailable ? productLink(firstAvailable) : "/shop"} className={s.cta}>
            {firstAvailable ? "Shop the Anime Edit" : "All bedding"} <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <div className={s.endNav}>
          <Link href="/"><ArrowLeft size={17} aria-hidden="true" /> Back to ARIKA</Link>
          <a href="#anime-top">Back to top <ArrowUp size={16} aria-hidden="true" /></a>
        </div>
      </footer>
    </main>
  );
}
