import type { PhotoType } from "@/lib/photo-shared";

export const WORKSHOP_MEDIA_BUCKET = "workshop-media";

export function vehicleCoverPath(userId: string, vehicleId: string) {
  return `${userId}/vehicles/${vehicleId}/cover`;
}

export function vehicleConditionPhotoPrefix(userId: string, vehicleId: string) {
  return `${userId}/vehicles/${vehicleId}/condition/`;
}

export function vehicleConditionPhotoPath(
  userId: string,
  vehicleId: string,
  fileName: string,
) {
  return `${vehicleConditionPhotoPrefix(userId, vehicleId)}${fileName}`;
}

export function recordPhotoPrefix(
  userId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
) {
  return `${userId}/vehicles/${vehicleId}/records/${recordId}/${kind}/`;
}

export function recordPhotoPath(
  userId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
  fileName: string,
) {
  return `${recordPhotoPrefix(userId, vehicleId, recordId, kind)}${fileName}`;
}

export const MAX_PHOTOS_PER_RECORD = 20;
export const MAX_CONDITION_PHOTOS_PER_VEHICLE = 20;
