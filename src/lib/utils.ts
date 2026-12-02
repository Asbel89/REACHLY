import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function truncate(value: string, max = 120): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}

/**
 * Return a safe, rooted, same-origin redirect path, or `fallback`.
 *
 * Hardened against open-redirect bypasses (REACHLY Â§8 / OWASP Unvalidated
 * Redirects & Forwards, ASVS V5.1.5 / V14.1):
 *  - must start with a single "/" (no scheme like `javascript:`/`https:`);
 *  - reject protocol-relative `//` and the backslash variant `/\`;
 *  - reject any backslash `\`, which WHATWG URL normalizes to `/`
 *    (e.g. `/\evil.com` -> `//evil.com` -> `http://evil.com`);
 *  - strip control characters / whitespace tricks (URL parser + origin check);
 *  - construct `new URL(value, base)` and require `url.origin === base`;
 *  - return only `pathname + search + hash`, never an absolute external URL.
 */
export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim();
  if (trimmed.length === 0) return fallback;

  // Must be a rooted path, not a scheme-relative or scheme-qualified URL.
  if (!trimmed.startsWith("/")) return fallback;
  // Reject protocol-relative `//...` and backslash variants `/\...`.
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  // Any backslash can be normalized to `/` by browsers/URL parsers.
  if (trimmed.includes("\\")) return fallback;

  const base = "http://localhost";
  try {
    const url = new URL(trimmed, base);
    // Same-origin only; external origins are rejected.
    if (url.origin !== base) return fallback;
    if (!url.pathname.startsWith("/")) return fallback;

    const normalized = `${url.pathname}${url.search}${url.hash}`;
    if (normalized.includes("\\")) return fallback;
    if (normalized.startsWith("//") || normalized.startsWith("/\\")) return fallback;
    return normalized;
  } catch {
    return fallback;
  }
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

