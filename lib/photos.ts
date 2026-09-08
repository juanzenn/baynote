import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { getSignedMediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";

export const photoTypeValues = [
  "before",
  "during",
  "after",
  "general",
] as const;

export type PhotoType = (typeof photoTypeValues)[number];

export type PhotoRecord = {
  id: string;
  maintenanceRecordId: string;
  storagePath: string;
  photoType: PhotoType;
  caption: string | null;
  createdAt: string;
  signedUrl?: string | null;
};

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

export async function listRecordPhotos(recordId: string) {
  if (!getSupabasePublicEnv()) {
    return [] as PhotoRecord[];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("photos")
    .select(
      "id, maintenance_record_id, storage_path, photo_type, caption, created_at",
    )
    .eq("user_id", user.id)
    .eq("maintenance_record_id", recordId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message || copy.photos.errors.upload);
  }

  const photos = (data as PhotoRow[]).map(mapPhoto);
  const withUrls = await Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      signedUrl: await getSignedMediaUrl(photo.storagePath),
    })),
  );

  return withUrls;
}

export function groupPhotosByType(photos: PhotoRecord[]) {
  const groups: Record<PhotoType, PhotoRecord[]> = {
    before: [],
    during: [],
    after: [],
    general: [],
  };
  for (const photo of photos) {
    groups[photo.photoType].push(photo);
  }
  return groups;
}
