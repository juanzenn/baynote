import "server-only";

import { createClient } from "@supabase/supabase-js";

import { requireSupabasePublicEnv } from "@/lib/env";

/**
 * Cookie-free Supabase client for Data Cache fills.
 * Pass the caller's access token so RLS still applies; never use inside
 * `"use cache"` / `unstable_cache` without a userId-scoped cache key.
 */
export function createAuthedClient(accessToken: string) {
  const { url, anonKey } = requireSupabasePublicEnv();

  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
