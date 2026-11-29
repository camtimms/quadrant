import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // NFR29 (T56, design 29.4): security headers on every response, pages
  // and files alike. What each one does is written in securityHeaders.ts.
  // Next.js reads .env.local before this file, so the address is there
  // locally; on Vercel it comes from the project's settings.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
          isDev: process.env.NODE_ENV === "development",
        }),
      },
    ];
  },
  experimental: {
    // R108 (T55, design 29.3.4): the phone keeps each page it has loaded
    // for up to 60 seconds and shows that copy again if the member comes
    // back within the minute, with no request to the server. "dynamic" is
    // the setting for pages built fresh per visit, which is every signed-in
    // page here; its default is 0 (never kept). A member's own save throws
    // the kept copies away, so their change shows at once (E93; tested in
    // tests/e2e/freshness.spec.ts).
    staleTimes: { dynamic: 60 },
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
