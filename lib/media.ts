import { cache } from "react";

import { WORKSHOP_MEDIA_BUCKET, vehicleCoverPath } from "@/lib/supabase/storage";
import { createClient } from "@/lib/supabase/server";

export const getSignedMediaUrl = cache(async function getSignedMediaUrl(
  path: string | null | undefined,
  expiresInSeconds = 60 * 60,
): Promise<string | null> {
  if (!path) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
});

export { WORKSHOP_MEDIA_BUCKET, vehicleCoverPath };
