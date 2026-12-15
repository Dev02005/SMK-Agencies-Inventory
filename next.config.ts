import type { NextConfig } from "next";

/** Sent with every page: no framing by other sites (clickjacking), no MIME sniffing, and only the device features the app uses. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Location for attendance check-in, camera for bill photos; nothing else.
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // Offline banner plus automatic retry of page loads and saves once the connection is back.
    useOffline: true,
  },
  // Settings › Products and Settings › Customer banners moved to Sales › Customer app; old links and bookmarks still land.
  async redirects() {
    return [
      { source: "/settings/products", destination: "/customer-app", permanent: false },
      { source: "/settings/banners", destination: "/customer-app/banners", permanent: false },
      // Banks has no page of its own: its entries are authorised on the bank side of Receipts & payments.
      { source: "/money/banks", destination: "/money?view=bank", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The service worker is always re-checked, and may only run code from this site.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
