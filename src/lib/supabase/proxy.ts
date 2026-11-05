import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabasePublicEnv } from "@/lib/env";
import {
  authExchangeRoutes,
  authRoutes,
  defaultSignedInRoute,
  routes,
} from "@/lib/routes";

/**
 * Public client share links:
 * `/t/<token>` job, `/t/l/<token>` liquidación, `/t/l/i/<token>` installment.
 */
function isPublicSharePath(pathname: string) {
  return /^\/t\/(?:l\/(?:i\/)?)?[^/]+$/.test(pathname);
}

/** Workshop invite accept (`/invitar/<token>`) is reachable logged out. */
function isInvitePath(pathname: string) {
  return /^\/invitar\/[^/]+$/.test(pathname);
}

function isAuthExchangePath(pathname: string) {
  return authExchangeRoutes.some((route) => pathname === route);
}

/** Redirect without dropping cookies set while refreshing the Supabase session. */
function redirectWithSessionCookies(
  url: URL,
  supabaseResponse: NextResponse,
) {
  const redirect = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach(({ name, value }) => {
    redirect.cookies.set(name, value);
  });
  return redirect;
}

export async function updateSession(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAuthRoute = authRoutes.some((route) => pathname === route);
  const isPublicShare = isPublicSharePath(pathname);
  const isInvite = isInvitePath(pathname);
  const isAuthExchange = isAuthExchangePath(pathname);
  const isPublicUnauthed = isPublicShare || isInvite || isAuthExchange;

  if (pathname === routes.root) {
    const url = request.nextUrl.clone();
    url.pathname = user ? defaultSignedInRoute : routes.signIn;
    return redirectWithSessionCookies(url, supabaseResponse);
  }

  if (!user && !isAuthRoute && !isPublicUnauthed) {
    const url = request.nextUrl.clone();
    url.pathname = routes.signIn;
    return redirectWithSessionCookies(url, supabaseResponse);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = defaultSignedInRoute;
    return redirectWithSessionCookies(url, supabaseResponse);
  }

  return supabaseResponse;
}
