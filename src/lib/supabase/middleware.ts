import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig } from "./config";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/admin"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectWithCookies(request: NextRequest, source: NextResponse, pathname: string, search = "") {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = search;
  const redirectResponse = NextResponse.redirect(target);
  source.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  const { url, anonKey, configured } = getSupabaseConfig();

  if (!configured) {
    return NextResponse.next({ request });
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
            secure: process.env.NODE_ENV === "production",
          });
        });
      },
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
    );
  }

  if (user && AUTH_PAGES.includes(pathname)) {
    return redirectWithCookies(request, response, "/dashboard");
  }

  return response;
}
