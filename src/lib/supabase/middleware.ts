import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { buildCsp, generateNonce } from "@/lib/security";

import { getSupabaseConfig } from "./config";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/admin"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectWithCookies(
  request: NextRequest,
  source: NextResponse,
  pathname: string,
  search = "",
  csp?: string,
) {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = search;
  const redirectResponse = NextResponse.redirect(target);
  source.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  if (csp) redirectResponse.headers.set("Content-Security-Policy", csp);
  return redirectResponse;
}

function applySecurityHeaders(response: NextResponse, csp: string) {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function updateSession(request: NextRequest) {
  const { url, anonKey, configured } = getSupabaseConfig();
  const isProd = process.env.NODE_ENV === "production";

  // Per-request CSP nonce. Next.js reads `x-nonce` + `Content-Security-Policy`.
  const nonce = generateNonce();
  const csp = buildCsp({ nonce, supabaseUrl: url, isProd });

  // Always attach nonce + CSP to the request so Next can stamp its own scripts.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);

  if (!configured) {
    return applySecurityHeaders(NextResponse.next({ request }), csp);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, {
            ...options,
            // Security hardening: session cookies are httpOnly + secure + SameSite.
            httpOnly: true,
            secure: isProd,
            sameSite: "lax",
            path: "/",
          });
        });
      },
    },
    // Security hardening: force secure cookie defaults.
    cookieOptions: {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && isProtected(pathname)) {
    return redirectWithCookies(
      request,
      response,
      "/login",
      `?next=${encodeURIComponent(`${pathname}${search}`)}`,
      csp,
    );
  }

  if (user && AUTH_PAGES.includes(pathname)) {
    return redirectWithCookies(request, response, "/dashboard", "", csp);
  }

  return applySecurityHeaders(response, csp);
}
