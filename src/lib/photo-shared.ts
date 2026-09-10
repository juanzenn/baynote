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
