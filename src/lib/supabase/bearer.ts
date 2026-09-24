import "server-only";

import { createClient } from "@supabase/supabase-js";

import { requireSupabasePublicEnv } from "@/lib/env";

/**
 * Cookie-free Supabase client for use inside `unstable_cache` (no `cookies()`).
 * Call only after membership is proven; pass the caller's access token for RLS.
 */
export function createBearerClient(accessToken: string) {
  const { url, anonKey } = requireSupabasePublicEnv();
  return createClient(url, anonKey, {
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
