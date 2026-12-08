import type { NextConfig } from "next";

/**
 * Security headers applied to every response.
 *
 * Content-Security-Policy is NOT set here: it is emitted per-request in
 * `src/lib/supabase/middleware.ts` with a cryptographic nonce + `strict-dynamic`
 * (see `src/lib/security.ts`). Keeping CSP in middleware lets us inject a
 * per-request nonce while `script-src` drops `'unsafe-inline'`.
 */
const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  // Don't advertise the framework version (information disclosure).
  poweredByHeader: false,
  eslint: {
    // SECURITY NOTE: lint is NOT run during build; CI must run `npm run lint`.
    // Kept true to avoid breaking existing builds; see SECURITY.md.
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverActions: {
      // 6mb allows a 5MB PDF + multipart overhead; DB/storage still cap at 5MB.
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), accelerometer=(), gyroscope=(), magnetometer=(), midi=(), hid=(), browsing-topics=(), interest-cohort=(), display-capture=(), fullscreen=(self), autoplay=(self)",
          },
          // Do not leak DNS prefetches to third parties.
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "Origin-Agent-Cluster", value: "?1" },
        ],
      },
    ];
  },
};

export default nextConfig;
