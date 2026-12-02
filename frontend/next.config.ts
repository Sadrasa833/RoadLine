import type { NextConfig } from "next";

const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
const apiUrl = rawApiUrl.startsWith("http")
  ? new URL(rawApiUrl)
  : null;
const apiPrefix = rawApiUrl.startsWith("/")
  ? rawApiUrl.replace(/\/$/, "")
  : "/api/v1";
const internalBase = (
  process.env.API_INTERNAL_URL ||
  (apiUrl ? apiUrl.origin : "http://127.0.0.1:8000")
).replace(/\/$/, "");
const backendRoot = internalBase.endsWith("/api/v1")
  ? internalBase.slice(0, -"/api/v1".length)
  : internalBase;

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "http",
    hostname: "localhost",
    port: "8000",
    pathname: "/media/**",
  },
  {
    protocol: "http",
    hostname: "127.0.0.1",
    port: "8000",
    pathname: "/media/**",
  },
];
if (apiUrl) {
  remotePatterns.unshift({
    protocol: apiUrl.protocol.replace(":", "") as "http" | "https",
    hostname: apiUrl.hostname,
    port: apiUrl.port,
    pathname: "/media/**",
  });
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns,
  },
  async rewrites() {
    if (!rawApiUrl.startsWith("/")) return [];
    return [
      {
        source: `${apiPrefix}/:path*`,
        // Next.js removes trailing slashes before rewrites while Django's
        // routes require them. Restore the slash on the private backend URL so
        // public API requests do not bounce between a 308 and a 301.
        destination: `${backendRoot}${apiPrefix}/:path*/`,
      },
      {
        source: "/media/:path*",
        destination: `${backendRoot}/media/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
