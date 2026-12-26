import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { BRAND, SITE_URL } from "@/lib/site";
import "./globals.css";

// Loaded directly: the package entry would ship all five pixel styles.
const pixel = localFont({ src: "./GeistPixel-Square.woff2", variable: "--font-pixel-square", weight: "500", fallback: ["ui-monospace", "monospace"], adjustFontFallback: false });

export const metadata: Metadata = {
  // Only the domain: Next.js adds the base path to the share image itself.
  metadataBase: new URL(new URL(SITE_URL).origin),
  title: { default: `${BRAND}: Minecraft cinematics, videos, thumbnails and trailers`, template: `%s | ${BRAND}` },
  description: "Cinematic Minecraft storytelling, SMP and server trailers, long-form video editing and thumbnails. See the work and hire on Fiverr.",
  openGraph: { type: "website", siteName: BRAND, locale: "en" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#050505" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${pixel.variable}`}>
      {/* Browser extensions add their own attributes to the body before React starts; that isn't an error of the site. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}