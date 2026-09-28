import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { routes, safeAuthNextPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

/**
 * Token-hash exchange for Auth email templates that use
 * `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=…`
 * (Supabase PKCE password-reset docs).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeAuthNextPath(
    searchParams.get("next"),
    routes.updatePassword,
  );

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  const failed = new URL(routes.forgotPassword, origin);
  failed.searchParams.set("error", "recovery");
  return NextResponse.redirect(failed);
}
