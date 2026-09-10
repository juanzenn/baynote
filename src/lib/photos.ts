import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { signMediaPath } from "@/lib/media";
import {
  type PhotoRecord,
  type PhotoType,
} from "@/lib/photo-shared";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

export type { PhotoRecord, PhotoType } from "@/lib/photo-shared";
export { groupPhotosByType, photoTypeValues } from "@/lib/photo-shared";

type PhotoRow = {
  id: string;
  maintenance_record_id: string;
  storage_path: string;
  photo_type: PhotoType;
  caption: string | null;
  created_at: string;
};

function mapPhoto(row: PhotoRow): PhotoRecord {
  return {
    id: row.id,
    maintenanceRecordId: row.maintenance_record_id,
    storagePath: row.storage_path,
    photoType: row.photo_type,
    caption: row.caption,
    createdAt: row.created_at,
  };
}

async function loadRecordPhotos(
  userId: string,
  accessToken: string,
  recordId: string,
): Promise<(PhotoRecord & { signedUrl: string | null })[]> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase
    .from("photos")
    .select(
      "id, maintenance_record_id, storage_path, photo_type, caption, created_at",
    )
    .eq("user_id", userId)
    .eq("maintenance_record_id", recordId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message || copy.photos.errors.upload);
  }

  const photos = (data as PhotoRow[]).map(mapPhoto);
  return Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      signedUrl: await signMediaPath(accessToken, photo.storagePath),
    })),
  );
}

export async function listRecordPhotos(recordId: string) {
  if (!getSupabasePublicEnv()) {
    return [] as PhotoRecord[];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["record-photos", user.id, recordId],
    [cacheTags.records(user.id)],
    () => loadRecordPhotos(user.id, accessToken, recordId),
  );
}
