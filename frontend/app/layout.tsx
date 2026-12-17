import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SAM Services Group | Roadside Assistance, Towing & Transportation",
    template: "%s | SAM Services Group",
  },
  description:
    "Request roadside assistance, towing, and transportation services from SAM Services Group at 642 Sheppard Ave East, Toronto, ON M2K 1B9. Call 647-581-0088.",
  keywords: [
    "roadside assistance",
    "towing",
    "transportation",
    "fuel delivery",
    "tire services",
    "battery services",
    "lockouts",
    "flatbed towing",
    "Toronto",
    "Ontario",
  ],
  openGraph: {
    type: "website",
    locale: "en_CA",
    siteName: "SAM Services Group",
    title: "SAM Services Group | Roadside Assistance, Towing & Transportation",
    description:
      "Roadside assistance, towing services, and transportation up to 12,000 lb. Call 647-581-0088 or submit a request online.",
    images: [{ url: "/images/hero-tow-truck.jpg", width: 1600, height: 1067 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SAM Services Group",
    description:
      "Roadside assistance, towing, and transportation services. Call 647-581-0088.",
    images: ["/images/hero-tow-truck.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0F2744",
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
