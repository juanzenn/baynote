"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { invalidateWorkshopCache } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import {
  MAX_PHOTOS_PER_RECORD,
  WORKSHOP_MEDIA_BUCKET,
  recordPhotoPath,
} from "@/lib/supabase/storage";
import { createClient } from "@/lib/supabase/server";
import { photoTypeValues, type PhotoType } from "@/lib/photo-shared";

function revalidatePhotoCaches(
  userId: string,
  recordId: string,
  vehicleId: string,
) {
  invalidateWorkshopCache(userId, "records", "vehicles");
  revalidatePath(routes.work(recordId));
  revalidatePath(routes.workEdit(recordId));
  revalidatePath(routes.vehicle(vehicleId));
}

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

function isPhotoType(value: string): value is PhotoType {
  return (photoTypeValues as readonly string[]).includes(value);
}

export async function uploadRecordPhotos(
  recordId: string,
  formData: FormData,
) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: record, error: recordError } = await auth.supabase
    .from("maintenance_records")
    .select("id, vehicle_id, status")
    .eq("id", recordId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (recordError || !record) {
    return { error: copy.maintenance.errors.notFound };
  }

  if (record.status !== "draft" && record.status !== "in_progress") {
    return { error: copy.photos.errors.locked };
  }

  const photoTypeRaw = String(formData.get("photoType") ?? "general");
  if (!isPhotoType(photoTypeRaw)) {
    return { error: copy.photos.errors.upload };
  }
  const photoType = photoTypeRaw;

  const captionRaw = formData.get("caption");
  const caption =
    typeof captionRaw === "string" && captionRaw.trim() !== ""
      ? captionRaw.trim()
      : null;

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return { error: copy.photos.errors.notImage };
  }

  const { count, error: countError } = await auth.supabase
    .from("photos")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .eq("maintenance_record_id", recordId);

  if (countError) {
    return { error: copy.photos.errors.upload };
  }

  const existing = count ?? 0;
  if (existing >= MAX_PHOTOS_PER_RECORD) {
    return { error: copy.photos.errors.maxPhotos };
  }

  const slots = MAX_PHOTOS_PER_RECORD - existing;
  const toUpload = files.slice(0, slots);
  let uploaded = 0;
  const failures: string[] = [];

  for (const file of toUpload) {
    const fileName = `${randomUUID()}.jpg`;
    const path = recordPhotoPath(
      auth.user.id,
      record.vehicle_id,
      recordId,
      photoType,
      fileName,
    );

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

    const { error: insertError } = await auth.supabase.from("photos").insert({
      user_id: auth.user.id,
      maintenance_record_id: recordId,
      storage_path: path,
      photo_type: photoType,
      caption,
    });

    if (insertError) {
      await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([path]);
      failures.push(file.name || fileName);
      continue;
    }

    uploaded += 1;
  }

  revalidatePhotoCaches(auth.user.id, recordId, record.vehicle_id);

  if (uploaded === 0) {
    return {
      error: copy.photos.errors.upload,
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

export async function deleteRecordPhoto(photoId: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: photo, error: photoError } = await auth.supabase
    .from("photos")
    .select(
      "id, storage_path, maintenance_record_id, maintenance_records(status, vehicle_id)",
    )
    .eq("id", photoId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (photoError || !photo) {
    return { error: copy.photos.errors.remove };
  }

  const recordJoin = photo.maintenance_records as
    | { status: string; vehicle_id: string }
    | { status: string; vehicle_id: string }[]
    | null;
  const record = Array.isArray(recordJoin) ? recordJoin[0] : recordJoin;

  if (!record) {
    return { error: copy.photos.errors.remove };
  }

  if (record.status !== "draft" && record.status !== "in_progress") {
    return { error: copy.photos.errors.removeLocked };
  }

  const { error: deleteRowError } = await auth.supabase
    .from("photos")
    .delete()
    .eq("id", photoId)
    .eq("user_id", auth.user.id);

  if (deleteRowError) {
    return { error: copy.photos.errors.remove };
  }

  await auth.supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .remove([photo.storage_path]);

  revalidatePhotoCaches(
    auth.user.id,
    photo.maintenance_record_id,
    record.vehicle_id,
  );

  return { success: copy.photos.removed };
}
