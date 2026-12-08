/**
 * Best-effort in-memory rate limiter.
 *
 * IMPORTANT (defense-in-depth, not a complete solution):
 * This protects a single Node.js process. On serverless platforms (e.g. Vercel)
 * each instance has its own memory, so limits are per-instance. For global,
 * production-grade limiting back this with a shared store (Upstash Redis,
 * Vercel KV, or a Supabase `rate_limits` table + SECURITY DEFINER RPC) and/or
 * rely on Supabase Auth's own server-side rate limits + a WAF/CAPTCHA.
 *
 * We intentionally fail OPEN (never throw) so a limiter bug cannot lock out
 * legitimate users; higher layers (Supabase Auth rate limits) still apply.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 50_000;

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
}

function sweep(now: number): void {
  // Opportunistic cleanup to bound memory. Cheap and rare.
  if (buckets.size < MAX_KEYS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // If still oversized, drop oldest-inserted entries (FIFO approximation).
  while (buckets.size > MAX_KEYS) {
    const firstKey = buckets.keys().next().value;
    if (firstKey === undefined) break;
    buckets.delete(firstKey);
  }
}

/**
 * @param key   Unique key, e.g. `login:${email}` or `login-ip:${ip}`.
 * @param limit Max attempts allowed within `windowMs`.
 * @param windowMs Window length in milliseconds.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  if (limit <= 0 || windowMs <= 0) return { ok: true, remaining: 0, retryAfterMs: 0 };

  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  existing.count += 1;
  const ok = existing.count <= limit;
  const retryAfterMs = ok ? 0 : Math.max(existing.resetAt - now, 0);
  return { ok, remaining: Math.max(limit - existing.count, 0), retryAfterMs };
}

/** Reset a key (e.g. clear failed-attempt counter after a successful login). */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** Extract a best-effort client IP from forwarding headers. Never trust it for security; use only for limiting. */
export function clientIpFromHeaders(headerStore: { get(name: string): string | null }): string {
  const xff = headerStore.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return headerStore.get("x-real-ip")?.trim() || "unknown";
}

/** Convenience: apply two checks (per-subject + per-IP). Returns ok=false if either trips. */
export function rateLimitBoth(
  subjectKey: string,
  ip: string,
  opts: { subjectLimit: number; ipLimit: number; windowMs: number },
): RateLimitResult {
  const a = rateLimit(subjectKey, opts.subjectLimit, opts.windowMs);
  const b = rateLimit(`ip:${ip}`, opts.ipLimit, opts.windowMs);
  const ok = a.ok && b.ok;
  return {
    ok,
    remaining: Math.min(a.remaining, b.remaining),
    retryAfterMs: Math.max(a.retryAfterMs, b.retryAfterMs),
  };
}
