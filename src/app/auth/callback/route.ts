import { NextResponse, type NextRequest } from "next/server";

import { routes, safeAuthNextPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

/**
 * PKCE email-link landing: exchanges `?code=` for a session cookie, then
 * redirects to `next` (defaults to nueva-contrasena for recovery).
 *
 * Works with Supabase’s default `{{ .ConfirmationURL }}` recovery template
 * when `resetPasswordForEmail` sets `redirectTo` to this route.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeAuthNextPath(
    searchParams.get("next"),
    routes.updatePassword,
  );

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  const failed = new URL(routes.forgotPassword, origin);
  failed.searchParams.set("error", "recovery");
  return NextResponse.redirect(failed);
}
