import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { getSignedMediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type VehicleConditionPhoto = {
  id: string;
  vehicleId: string;
  storagePath: string;
  caption: string | null;
  createdAt: string;
  signedUrl?: string | null;
};

type VehiclePhotoRow = {
  id: string;
  vehicle_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
};

function mapPhoto(row: VehiclePhotoRow): VehicleConditionPhoto {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    storagePath: row.storage_path,
    caption: row.caption,
    createdAt: row.created_at,
  };
}

export async function listVehicleConditionPhotos(vehicleId: string) {
  if (!getSupabasePublicEnv()) {
    return [] as VehicleConditionPhoto[];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return [];
  }

  const { data, error } = await supabase
    .from("vehicle_photos")
    .select("id, vehicle_id, storage_path, caption, created_at")
    .eq("workshop_id", workshopId)
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(
      error.message || copy.vehicles.conditionPhotos.errors.upload,
    );
  }

  const photos = (data as VehiclePhotoRow[]).map(mapPhoto);
  return Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      signedUrl: await getSignedMediaUrl(photo.storagePath),
    })),
  );
}
