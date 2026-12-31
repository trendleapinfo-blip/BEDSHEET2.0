import {
  Cormorant_Garamond,
  Instrument_Serif,
  Plus_Jakarta_Sans,
  Geist_Mono,
  Outfit,
  WindSong,
  Josefin_Slab
} from "next/font/google";
import "./globals.css";
// import Chatbot from "./components/Chatbot";
import ScrollToTop from "./components/ScrollToTop";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import AnalyticsTracker from "./components/AnalyticsTracker";
import ReferralTracker from "./components/ReferralTracker";
import ShoppingRoot from "./components/shop/ShoppingRoot";
import shopStyles from "./components/shop/shop.module.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

/* Temporary commercial-safe substitute for PP Editorial New (SIL OFL) */
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});
const windSong = WindSong({
  variable: "--font-windsong",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const josefinSlab = Josefin_Slab({
  variable: "--font-josefin-slab",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  metadataBase: new URL('https://www.closetrush.in'),
  title: {
    default: "ClosetRush | Premium Bedsheets & Anime Bedding",
    template: "%s | ClosetRush"
  },
  description: "Discover anime-inspired bedsheets and distinctive bedding designs at ClosetRush. Shop single bedsheet sets with matching pillow covers and delivery across India.",
  keywords: ["anime bedsheet", "anime bedding", "bedsheet set", "pillow cover", "single bedsheet", "luffy bedsheet", "closetrush", "buy bedsheets online", "premium bedsheets india"],
  openGraph: {
    title: "ClosetRush | Premium Bedsheets & Anime Bedding",
    description: "Discover anime-inspired bedsheets and distinctive bedding designs at ClosetRush. Shop single bedsheet sets with matching pillow covers and delivery across India.",
    url: "https://www.closetrush.in",
    siteName: "ClosetRush",
    images: [
      {
        url: "/logo.png",
        width: 800,
        height: 600,
        alt: "ClosetRush Premium Bedding"
      }
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ClosetRush | Premium Bedsheets & Anime Bedding",
    description: "Discover anime-inspired bedsheets and distinctive bedding designs at ClosetRush. Shop single bedsheet sets with matching pillow covers and delivery across India.",
    images: ["/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "ClosetRush",
    statusBarStyle: "black-translucent",
  },
  verification: {
    google: "0EETb5ay93vXXuJYFgzVq0UXtcKtuZhjMWSQsY0biiw",
  },
};

export const viewport = {
  themeColor: "#032026",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${cormorant.variable} ${instrumentSerif.variable} ${geistMono.variable} ${outfit.variable} ${windSong.variable} ${josefinSlab.variable} ${shopStyles.tokenScope} min-h-screen antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Clash Display & General Sans — Indian Type Foundry (ITF Free Font License, free for commercial use) */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=general-sans@400,500,600,700&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col" suppressHydrationWarning>
        <Script
          id="pwa-sw-registration"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      console.log('PWA ServiceWorker registration successful');
                      // Force check for updates every time the app loads
                      registration.update();
                    },
                    function(err) {
                      console.log('PWA ServiceWorker registration failed: ', err);
                    }
                  );
                });

                // Auto-refresh the PWA when a new update (new commit) is detected and activated
                let refreshing = false;
                navigator.serviceWorker.addEventListener('controllerchange', function() {
                  if (!refreshing) {
                    refreshing = true;
                    window.location.reload();
                  }
                });
              }
            `,
          }}
        />
        <ScrollToTop />
        <ReferralTracker />
        <ShoppingRoot>
          {children}
        </ShoppingRoot>
        {/* <Chatbot /> */}
        <Analytics />
        <AnalyticsTracker />
      </body>
    </html>
  );
}
