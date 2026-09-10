import "server-only";

import { cache } from "react";
import type { User } from "@supabase/supabase-js";

import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type AuthContext = {
  user: User;
  accessToken: string;
};

/**
 * One auth resolution per request. Prefer this over calling
 * `createClient` + `getUser` in every lib getter.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    return null;
  }

  return { user, accessToken: session.access_token };
});
