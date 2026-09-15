import type { PhotoType } from "@/lib/photo-shared";

export const WORKSHOP_MEDIA_BUCKET = "workshop-media";

export function vehicleCoverPath(workshopId: string, vehicleId: string) {
  return `${workshopId}/vehicles/${vehicleId}/cover`;
}

export function vehicleConditionPhotoPrefix(
  workshopId: string,
  vehicleId: string,
) {
  return `${workshopId}/vehicles/${vehicleId}/condition/`;
}

export function vehicleConditionPhotoPath(
  workshopId: string,
  vehicleId: string,
  fileName: string,
) {
  return `${vehicleConditionPhotoPrefix(workshopId, vehicleId)}${fileName}`;
}

export function recordPhotoPrefix(
  workshopId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
) {
  return `${workshopId}/vehicles/${vehicleId}/records/${recordId}/${kind}/`;
}

export function recordPhotoPath(
  workshopId: string,
  vehicleId: string,
  recordId: string,
  kind: PhotoType,
  fileName: string,
) {
  return `${recordPhotoPrefix(workshopId, vehicleId, recordId, kind)}${fileName}`;
}

export const MAX_PHOTOS_PER_RECORD = 20;
export const MAX_CONDITION_PHOTOS_PER_VEHICLE = 20;
