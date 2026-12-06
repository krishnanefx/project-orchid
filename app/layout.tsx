import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { siteUrl, shareImage } from "@/lib/site-metadata";

// DM Sans, the UKSSC website's typeface. Variable weight and optical size.
const dmSans = DM_Sans({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-dm-sans"
});

const description = "Find your university’s Singapore society, see what’s on and RSVP. From the UKSSC.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Orchid | UKSSC",
  description,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" }
    ],
    apple: "/apple-touch-icon.png"
  },
  // Layout-level tags apply to every page, so no per-page url or canonical here.
  openGraph: {
    title: "Orchid | UKSSC",
    description,
    siteName: "Orchid",
    locale: "en_GB",
    type: "website",
    images: [shareImage]
  },
  twitter: {
    card: "summary_large_image",
    title: "Orchid | UKSSC",
    description,
    images: [shareImage.url]
  }
};

export const viewport: Viewport = {
  themeColor: "#fcf7f8"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={dmSans.variable}>
      <body>{children}</body>
    </html>
  );
}
