import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { requireSupabaseConfig } from "./config";

/**
 * Server-side Supabase client bound to the current request cookies.
 * Every query runs with the signed-in user's permissions and is subject to RLS.
 * No service_role key is used; this runs as `authenticated`.
 */
export async function createClient() {
  const { url, anonKey } = requireSupabaseConfig();
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              // Security hardening: httpOnly + secure + SameSite + path.
              httpOnly: true,
              secure: isProd,
              sameSite: "lax",
              path: "/",
            });
          });
        } catch {
          // Called from a Server Component: middleware refreshes the session instead.
        }
      },
    },
    cookieOptions: {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
    },
  });
}
