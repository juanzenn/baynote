"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import {
  MAX_CONDITION_PHOTOS_PER_VEHICLE,
  WORKSHOP_MEDIA_BUCKET,
  vehicleConditionPhotoPath,
} from "@/lib/supabase/storage";
import { createClient } from "@/lib/supabase/server";

async function requireUser() {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig as string };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.unauthenticated as string };
  }

  return { supabase, user };
}

export async function uploadVehicleConditionPhotos(
  vehicleId: string,
  formData: FormData,
) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: vehicle, error: vehicleError } = await auth.supabase
    .from("vehicles")
    .select("id, customer_id")
    .eq("id", vehicleId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (vehicleError || !vehicle) {
    return { error: copy.vehicles.errors.notFound };
  }

  const captionRaw = formData.get("caption");
  const caption =
    typeof captionRaw === "string" && captionRaw.trim() !== ""
      ? captionRaw.trim()
      : null;

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return { error: copy.vehicles.conditionPhotos.errors.notImage };
  }

  const { count, error: countError } = await auth.supabase
    .from("vehicle_photos")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .eq("vehicle_id", vehicleId);

  if (countError) {
    return { error: copy.vehicles.conditionPhotos.errors.upload };
  }

  const existing = count ?? 0;
  if (existing >= MAX_CONDITION_PHOTOS_PER_VEHICLE) {
    return { error: copy.vehicles.conditionPhotos.errors.maxPhotos };
  }

  const slots = MAX_CONDITION_PHOTOS_PER_VEHICLE - existing;
  const toUpload = files.slice(0, slots);
  let uploaded = 0;
  const failures: string[] = [];

  for (const file of toUpload) {
    const fileName = `${randomUUID()}.jpg`;
    const path = vehicleConditionPhotoPath(auth.user.id, vehicleId, fileName);

    const { error: uploadError } = await auth.supabase.storage
      .from(WORKSHOP_MEDIA_BUCKET)
      .upload(path, file, {
        upsert: false,
        contentType: file.type || "image/jpeg",
        cacheControl: "3600",
      });

    if (uploadError) {
      failures.push(file.name || fileName);
      continue;
    }

    const { error: insertError } = await auth.supabase
      .from("vehicle_photos")
      .insert({
        user_id: auth.user.id,
        vehicle_id: vehicleId,
        storage_path: path,
        caption,
      });

    if (insertError) {
      await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([path]);
      failures.push(file.name || fileName);
      continue;
    }

    uploaded += 1;
  }

  revalidatePath(routes.vehicle(vehicleId));
  revalidatePath(routes.vehicleEdit(vehicleId));
  revalidatePath(routes.customer(vehicle.customer_id));

  if (uploaded === 0) {
    return {
      error: copy.vehicles.conditionPhotos.errors.upload,
      uploaded: 0,
      failed: failures.length,
    };
  }

  const skippedForMax = files.length > slots;
  const partial = failures.length > 0 || skippedForMax;

  return {
    uploaded,
    failed: failures.length + (skippedForMax ? files.length - slots : 0),
    partial,
    maxReached: skippedForMax,
  };
}

export async function deleteVehicleConditionPhoto(photoId: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: photo, error: photoError } = await auth.supabase
    .from("vehicle_photos")
    .select("id, storage_path, vehicle_id, vehicles(customer_id)")
    .eq("id", photoId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (photoError || !photo) {
    return { error: copy.vehicles.conditionPhotos.errors.remove };
  }

  const vehicleJoin = photo.vehicles as
    | { customer_id: string }
    | { customer_id: string }[]
    | null;
  const vehicle = Array.isArray(vehicleJoin) ? vehicleJoin[0] : vehicleJoin;

  const { error: deleteRowError } = await auth.supabase
    .from("vehicle_photos")
    .delete()
    .eq("id", photoId)
    .eq("user_id", auth.user.id);

  if (deleteRowError) {
    return { error: copy.vehicles.conditionPhotos.errors.remove };
  }

  await auth.supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .remove([photo.storage_path]);

  revalidatePath(routes.vehicle(photo.vehicle_id));
  revalidatePath(routes.vehicleEdit(photo.vehicle_id));
  if (vehicle?.customer_id) {
    revalidatePath(routes.customer(vehicle.customer_id));
  }

  return { success: copy.vehicles.conditionPhotos.removed };
}
