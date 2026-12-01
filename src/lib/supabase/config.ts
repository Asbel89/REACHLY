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

export function getSiteUrl(fallbackOrigin?: string | null) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (fallbackOrigin) return fallbackOrigin.replace(/\/$/, "");
  return "http://localhost:3000";
}
