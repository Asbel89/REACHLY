/**
 * Content-Security-Policy builder.
 *
 * Nonce-based `script-src` + `'strict-dynamic'` (no `'unsafe-inline'` for scripts).
 * Next.js automatically applies the per-request nonce to its own scripts when
 * the `x-nonce` request header and `Content-Security-Policy` response header
 * are set in middleware. Inline `<script>` in app code must use the nonce.
 * `style-src` keeps `'unsafe-inline'` because Tailwind emits inline styles;
 * script execution is the primary XSS sink.
 */

export interface CspInput {
  nonce: string;
  supabaseUrl?: string | null;
  isProd: boolean;
}

export function buildCsp({ nonce, supabaseUrl, isProd }: CspInput): string {
  let supabaseOrigin = "";
  let supabaseWs = "";
  try {
    const u = supabaseUrl ? new URL(supabaseUrl) : null;
    if (u) {
      supabaseOrigin = u.origin;
      supabaseWs = u.origin.replace(/^http(s?):\/\//, "ws$1://");
    }
  } catch {
    // ignore malformed env; CSP simply won't include Supabase
  }

  const supabase = `${supabaseOrigin} ${supabaseWs}`.trim();
  const connectSrc = ["'self'", supabase].filter(Boolean).join(" ");

  // `'unsafe-eval'` only in dev (Next/React refresh). Never in production.
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    isProd ? "" : "'unsafe-eval'",
  ]
    .filter(Boolean)
    .join(" ");

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://wa.me https://api.whatsapp.com",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

/** Generate a cryptographically-random nonce. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  // base64url
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
