import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { WORKSHOP_MEDIA_BUCKET, vehicleCoverPath } from "@/lib/supabase/storage";
import { createAuthedClient } from "@/lib/supabase/authed";
import { getSupabasePublicEnv } from "@/lib/env";
import { withWorkshopCache } from "@/lib/workshop-cache";

const DEFAULT_SIGNED_URL_SECONDS = 60 * 60;

export async function signMediaPath(
  accessToken: string,
  path: string,
  expiresInSeconds = DEFAULT_SIGNED_URL_SECONDS,
): Promise<string | null> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

/**
 * Signed Storage URL for a private workshop-media path.
 * Cached for WORKSHOP_CACHE_REVALIDATE_SECONDS (≪ signing window).
 */
export async function getSignedMediaUrl(
  path: string | null | undefined,
  expiresInSeconds = DEFAULT_SIGNED_URL_SECONDS,
): Promise<string | null> {
  if (!path || !getSupabasePublicEnv()) {
    return null;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return null;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["signed-media", user.id, path, String(expiresInSeconds)],
    [cacheTags.vehicles(user.id), cacheTags.records(user.id)],
    () => signMediaPath(accessToken, path, expiresInSeconds),
  );
}

export { WORKSHOP_MEDIA_BUCKET, vehicleCoverPath };
