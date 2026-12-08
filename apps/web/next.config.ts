import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Test mode (Report-Only): the browser console lists what would be blocked, nothing is blocked.
// This list is NOT enforced on purpose: Google AdSense does not publish a domain list and only
// supports a strict nonce-based policy, so enforcing a domain list would break the ads.
// frame-src allows any https page because games come from several providers.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io",
  "frame-src 'self' https:",
  "media-src 'self' blob: https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  images: {
    // 85 is used by the game cards (sharper than the default 75).
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    unoptimized: isDev,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "gxaaqcyqvymbxnlkbuip.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      // Playgama thumbnails (games imported from the Playgama JSON export).
      {
        protocol: "https",
        hostname: "static.playgama.com",
        pathname: "/p-img/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "berryblue.online" }],
        destination: "https://www.berryblue.online/:path*",
        permanent: true,
      },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/terms", destination: "/terms-of-service", permanent: true },
      // Old category addresses. Change to permanent: true once the new pages are tested.
      { source: "/category/:slug", destination: "/categories/:slug", permanent: true },
      { source: "/tag/:slug", destination: "/categories/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Safe set for every page.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          { key: "Content-Security-Policy-Report-Only", value: csp },
          // Always enforced. None of these limit scripts, so ads and games keep working:
          // only we may frame BerryBlue pages, no plugins (<object>), and <base> cannot be hijacked.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
      {
        // Thumbnails ke naam hash wale nahi, is liye 1 din (purani copy dikha kar naya background mein).
        source: "/thumbs/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  transpilePackages: ["@berryblue/shared"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
