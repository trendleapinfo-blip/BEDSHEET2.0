"use client";

import React from "react";
import Link from "next/link";

/* ─── Social Icon SVGs ─────────────────────────────────────────── */
export const LinkedInIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

export const InstagramIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export const YoutubeIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

export const FacebookIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

export const WhatsAppIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);

export const mandatorySocialLinks = [
  {
    name: "LinkedIn",
    label: "LinkedIn",
    handle: "ClosetRush",
    href: "https://www.linkedin.com/company/closet-rush/",
    icon: LinkedInIcon,
  },
  {
    name: "Instagram",
    label: "Instagram",
    handle: "@closetrush_official",
    href: "https://www.instagram.com/closetrush_official?igsh=bTN1ZHhhN2Fvdzdv",
    icon: InstagramIcon,
  },
  {
    name: "YouTube",
    label: "YouTube",
    handle: "@Closetrush_official",
    href: "https://www.youtube.com/@Closetrush_official",
    icon: YoutubeIcon,
  },
  {
    name: "Facebook",
    label: "Facebook",
    handle: "ClosetRush",
    href: "https://www.facebook.com/share/1HHX3sAgZG/",
    icon: FacebookIcon,
  },
  {
    name: "WhatsApp",
    label: "WhatsApp",
    handle: "+91 75248 88707",
    href: "https://wa.me/+917524888707",
    icon: WhatsAppIcon,
  },
];

// ClosetRush · envelope inspired by @kedhareswer's String Tie Footer.
// Standalone Next.js component. Native details handles keyboard and touch.
export default function Footer() {
  return (
    <footer id="footer" className="crPost">
      <style>{styles}</style>
      <div className="cpShell">
        <div className="cpMain">
          <details className="cpLetter">
            <summary>
              <span className="cpFlap" aria-hidden="true" />
              <span className="cpSeal" aria-hidden="true">
                <svg width="40" height="86" viewBox="0 0 40 86" fill="none">
                  <path d="M13 18 C10 6 30 6 27 18 L13 68 C10 80 30 80 27 68 Z" stroke="#57391e" strokeWidth="2.4"/>
                </svg>
              </span>
              <span className="cpLabel">ClosetRush</span>
              <span className="cpPrompt"><span>Open a note ↓</span><span>Close note ↑</span></span>
            </summary>
            <div className="cpNote">
              <strong>Thank you.</strong>
              <p>For making a little room for us in your home. Sleep well tonight.</p>
              <i>With love, Arika</i>
            </div>
          </details>
          <nav aria-label="Explore">
            <h2>Explore</h2>
            <Link href="/">Home</Link>
            <Link href="/shop">Shop Bedding</Link>
            <Link href="/blog">Blog &amp; Sleep Guides</Link>
            <Link href="/about">About Us</Link>
            <Link href="/location">Service Locations</Link>
          </nav>
          <nav aria-label="Policies">
            <h2>Policies</h2>
            <Link href="/terms">Terms &amp; Conditions</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/shipping">Shipping &amp; Delivery</Link>
            <Link href="/cancellation">Cancellations &amp; Refunds</Link>
            <Link href="/login">Member Sign In</Link>
          </nav>
          <nav aria-label="Connect">
            <h2>Connect</h2>
            {mandatorySocialLinks.map(({ name, handle, href, icon: Icon }) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer"
                aria-label={name + " " + handle} className="cpHandle">
                <Icon className="cpIcon" />
                <span>{handle}</span>
              </a>
            ))}
          </nav>
        </div>
        <div className="cpStory">
          <p className="cpMotto">Premium bedding, <span>no compromise.</span></p>
          <p className="cpCopy">Organic luxury linens, ethically made and delivered direct to your door. India&apos;s first bedding brand built for the generation that cares about quality and conscience equally.</p>
          {/* <div className="cpSocial">
            {mandatorySocialLinks.map(({ name, href, icon: Icon }) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name} title={name}>
                <Icon className="cpIcon" />
              </a>
            ))}
          </div> */}
        </div>
        <div className="cpBase">
          {/* <Link href="/" className="cpHome" aria-label="ClosetRush home">ClosetRush<span>.</span></Link> */}
          <small>© {new Date().getFullYear()} ClosetRush. All rights reserved.</small>
          <small>Made with intention · Gurugram &amp; Noida</small>
        </div>
      </div>
    </footer>
  );
}

const styles = `
.crPost .cpStory{display:grid;grid-template-columns:1fr 2fr;align-items:center;gap:24px;padding:28px 0;border-top:1px solid #ffffff35}
.crPost .cpStory p{margin:0}
.crPost .cpMotto{font:700 clamp(1.35rem,2vw,1.8rem)/1.12 'Clash Display',Arial,sans-serif;letter-spacing:-.025em}
.crPost .cpMotto span{display:block;color:#05d4b5}
.crPost .cpCopy{color:#c6d6d4;font-size:.915rem;line-height:1.6;max-width:60ch}
.crPost .cpSocial{display:flex;flex-wrap:wrap;gap:16px}
.crPost .cpSocial a{justify-content:center;width:44px;height:44px;border:1px solid #ffffff50;border-radius:50%}
.crPost .cpSocial a:hover{background:#05d4b5;color:#032026}
.crPost .cpIcon{width:20px;height:20px;flex:none}
.crPost .cpHandle{gap:10px;max-width:100%;overflow-wrap:anywhere}
.crPost .cpHandle .cpIcon{width:17px;height:17px}
.crPost .cpHandle span{min-width:0}
.crPost{position:relative;z-index:20;background:#032026;color:#faf9f6;font-family:'General Sans',Arial,sans-serif;text-align:left}
.crPost *{box-sizing:border-box}
.crPost .cpShell{width:min(90%,1280px);margin:auto}
.crPost .cpMain{display:grid;grid-template-columns:1.85fr 1fr 1.2fr 1.1fr;gap:clamp(20px,3vw,48px);align-items:start;padding:clamp(40px,5vw,76px) 0}
.crPost nav{display:flex;align-items:flex-start;flex-direction:column;gap:0}
.crPost h2{font:700 .78rem/1.4 'General Sans',Arial,sans-serif;letter-spacing:.13em;text-transform:uppercase;color:#05d4b5;margin:0 0 14px}
.crPost a{display:inline-flex;align-items:center;min-height:44px;color:#dbe7e5;text-decoration:none;font-size:.96rem;line-height:1.35}
.crPost a:hover{color:#05d4b5;text-decoration:underline;text-underline-offset:5px}
.crPost :is(a,summary):focus-visible{outline:3px solid #05d4b5;outline-offset:4px}
.crPost .cpLetter{position:relative;width:100%;max-width:410px;align-self:center;background:#e5dbc6;color:#032026;border-radius:10px;box-shadow:0 12px 24px #00131670;transform:rotate(-2deg)}
.crPost summary{position:relative;display:block;min-height:224px;cursor:pointer;list-style:none;border-radius:inherit;font:bold .75rem/1.4 Arial,sans-serif;letter-spacing:.08em}
.crPost summary::-webkit-details-marker{display:none}
.crPost .cpFlap{position:absolute;inset:0 0 49%;background:linear-gradient(175deg,#fffdf5,#f6efdf);border-radius:10px 10px 30% 30%;box-shadow:0 4px 6px #57391e25}
.crPost .cpSeal{position:absolute;top:51%;left:50%;transform:translate(-50%,-50%);width:40px;height:86px;transition:transform .35s}
.crPost .cpSeal:before,.crPost .cpSeal:after{content:"";position:absolute;top:1px;left:3px;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle,#032026 10%,#f7ce8a 12% 24%,#05d4b5 26% 59%,#029f8a 61%);box-shadow:1px 3px 4px #412d1955}
.crPost .cpSeal:after{top:51px}
.crPost .cpSeal svg{position:relative;z-index:1}
.crPost .cpLabel{position:absolute;left:20px;top:17px;text-transform:uppercase;letter-spacing:.15em}
.crPost .cpPrompt{position:absolute;bottom:16px;right:20px;border-bottom:1px solid currentColor}
.crPost .cpPrompt span+span,.crPost [open] .cpPrompt span:first-child,.crPost [open] :is(.cpFlap,.cpSeal,.cpLabel){display:none}
.crPost [open] .cpPrompt span+span{display:inline}
.crPost .cpNote{position:relative;min-height:176px;padding:20px 24px 12px;background:#fffaf0;border-radius:10px;box-shadow:0 3px 8px #57391e20;animation:cpUnfold .32s ease-out}
.crPost .cpNote strong{font:italic 2rem/1.1 Georgia,serif}
.crPost .cpNote p{font-size:.95rem;line-height:1.4;margin:9px 0;color:#173c3e}
.crPost .cpNote i{font:italic 1rem Georgia,serif;color:#056357}
.crPost .cpBase{display:flex;align-items:center;gap:0 24px;flex-wrap:wrap;padding:18px 0;border-top:1px solid #ffffff35}
.crPost .cpBase a,.crPost small{font-size:.85rem;color:#c6d6d4}
.crPost .cpBase .cpHome{font-size:clamp(2rem,4vw,3.8rem);font-weight:800;letter-spacing:-.06em;color:white;margin-right:auto;text-decoration:none}
.crPost .cpHome span{color:#05d4b5}
@keyframes cpUnfold{from{transform:translateY(12px);opacity:.3}}
@media(hover:hover){.crPost summary:hover .cpSeal{transform:translate(-50%,-50%) rotate(12deg)}}
@media(max-width:1050px){.crPost .cpStory{grid-template-columns:1fr 2fr}.crPost .cpSocial{grid-column:1/-1}.crPost .cpMain{grid-template-columns:1fr 1fr;gap:34px}.crPost .cpLetter{grid-column:1/-1;justify-self:center}.crPost nav:last-child{grid-column:1/-1;flex-flow:row wrap;gap:0 24px}.crPost nav:last-child h2{width:100%;margin-bottom:5px}.crPost .cpBase .cpHome{width:100%}}
@media(max-width:540px){.crPost .cpStory{grid-template-columns:1fr;gap:16px}.crPost nav{min-width:0}.crPost nav a{overflow-wrap:anywhere}.crPost .cpBase{row-gap:8px}.crPost .cpBase small{line-height:1.5}.crPost .cpMain{gap:28px 16px;grid-template-columns: .9fr 1.1fr}.crPost a{font-size:.875rem}.crPost h2{font-size:.72rem;letter-spacing:.07em;margin-bottom:6px}.crPost .cpBase small{width:100%;margin-top:8px}.crPost .cpNote{padding:16px}.crPost nav:last-child{gap:0 16px}}
.crPost .cpLetter[open]{padding-bottom:48px;align-self:start}
.crPost .cpLetter[open] summary{position:absolute;inset:auto 0 0;min-height:48px}
@media(prefers-reduced-motion:reduce){.crPost .cpNote{animation:none}.crPost .cpSeal{transition:none}}
`;
