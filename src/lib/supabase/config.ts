export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const configured =
    url.startsWith("http://") || url.startsWith("https://")
      ? Boolean(anonKey) &&
        !url.includes("your-project") &&
        !anonKey.includes("your-anon-key") &&
        !anonKey.includes("your-publishable-key")
      : false;

  return { url, anonKey, configured };
}

export function requireSupabaseConfig() {
  const config = getSupabaseConfig();
  if (!config.configured) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) to your environment.",
    );
  }
  return config;
}

function isLocalOrigin(origin: string) {
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  } catch {
    return true;
  }
}

export function getSiteUrl(fallbackOrigin?: string | null) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const fallback = fallbackOrigin?.trim();
  const production = process.env.NODE_ENV === "production";

  if (configured && (!production || !isLocalOrigin(configured))) return configured.replace(/\/$/, "");
  if (fallback && (!production || !isLocalOrigin(fallback))) return fallback.replace(/\/$/, "");

  if (production) {
    const vercelProduction = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    const vercelUrl = process.env.VERCEL_URL?.trim();
    if (vercelProduction) return `https://${vercelProduction}`.replace(/\/$/, "");
    if (vercelUrl) return `https://${vercelUrl}`.replace(/\/$/, "");
  }

  if (configured) return configured.replace(/\/$/, "");
  if (fallback) return fallback.replace(/\/$/, "");
  return "http://localhost:3000";
}
