import type { NextConfig } from "next";

/**
 * Build a Content-Security-Policy that allows the app itself plus the Supabase
 * project (REST + Realtime websocket + Storage origin). Keep everything else
 * locked down. `script-src` still permits inline for Next.js hydration; tighten
 * with a per-request nonce + `strict-dynamic` in production after runtime
 * verification (see SECURITY_ARCHITECTURE.md). `'unsafe-eval'` only in dev.
 */
function buildCsp(): string {
  const isProd = process.env.NODE_ENV === "production";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";

  let supabaseOrigin = "";
  let supabaseWs = "";
  try {
    if (supabaseUrl) {
      const u = new URL(supabaseUrl);
      supabaseOrigin = u.origin;
      supabaseWs = u.origin.replace(/^http(s?):\/\//, "ws$1://");
    }
  } catch {
    // ignore malformed env; CSP simply won't include Supabase
  }

  const supabase = `${supabaseOrigin} ${supabaseWs}`.trim();
  const connectSrc = ["'self'", supabase].filter(Boolean).join(" ");
  const scriptSrc = ["'self'", "'unsafe-inline'", isProd ? "" : "'unsafe-eval'"]
    .filter(Boolean)
    .join(" ");

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://buy.stripe.com https://checkout.stripe.com",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: buildCsp() },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), accelerometer=(), gyroscope=(), magnetometer=(), midi=(), hid=(), browsing-topics=(), interest-cohort=()",
          },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;


