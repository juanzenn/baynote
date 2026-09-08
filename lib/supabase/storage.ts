export const WORKSHOP_MEDIA_BUCKET = "workshop-media";

export function vehicleCoverPath(userId: string, vehicleId: string) {
  return `${userId}/vehicles/${vehicleId}/cover`;
}

export function recordPhotoPrefix(
  userId: string,
  vehicleId: string,
  recordId: string,
  kind: "before" | "during" | "after" | "general",
) {
  return `${userId}/vehicles/${vehicleId}/records/${recordId}/${kind}/`;
}
