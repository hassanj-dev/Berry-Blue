import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // 85 is used by the game cards (sharper than the default 75).
    qualities: [75, 85],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "gxaaqcyqvymbxnlkbuip.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/terms", destination: "/terms-of-service", permanent: true },
      // Old category addresses. Change to permanent: true once the new pages are tested.
      { source: "/category/:slug", destination: "/categories/:slug", permanent: false },
      { source: "/tag/:slug", destination: "/categories/:slug", permanent: false },
    ];
  },
  async headers() {
    return [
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
