import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Roadline Towing & Transport | Towing, Recovery & Transport",
    template: "%s | Roadline Towing & Transport",
  },
  description:
    "Request light-duty towing, heavy recovery, roadside assistance, and specialized transport from one coordinated dispatch team.",
  keywords: [
    "towing",
    "roadside assistance",
    "heavy recovery",
    "flatbed towing",
    "vehicle transport",
    "Ontario towing",
  ],
  openGraph: {
    type: "website",
    locale: "en_CA",
    siteName: "Roadline Towing & Transport",
    title: "Roadline Towing & Transport",
    description:
      "Capable equipment. Careful operators. Clear communication. Request towing, recovery, or specialized transport.",
    images: [{ url: "/images/hero-tow-truck.jpg", width: 1600, height: 1067 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Roadline Towing & Transport",
    description:
      "Towing, recovery, roadside support, and specialized transport coordinated by real people.",
    images: ["/images/hero-tow-truck.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#101C2C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA">
      <body>{children}</body>
    </html>
  );
}
