import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const nextPath = safeRedirectPath(url.searchParams.get("next"), "/dashboard");

  if (!getSupabaseConfig().configured) {
    return NextResponse.redirect(new URL("/login?error=config", url.origin));
  }

  try {
    const supabase = await createClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(nextPath, url.origin));
      }
    }

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type: type as "signup" | "recovery" | "email" | "email_change" | "invite" | "magiclink",
        token_hash: tokenHash,
      });
      if (!error) {
        return NextResponse.redirect(new URL(nextPath, url.origin));
      }
    }
  } catch {
    // Fall through to the error redirect.
  }

  return NextResponse.redirect(new URL("/login?error=invalid_link", url.origin));
}
