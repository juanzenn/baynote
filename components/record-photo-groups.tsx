import { copy } from "@/lib/copy";
import {
  groupPhotosByType,
  photoTypeValues,
  type PhotoRecord,
} from "@/lib/photos";
import { cn } from "@/lib/utils";

const EMPHASIZED = new Set(["before", "after"]);

export function RecordPhotoGroups({ photos }: { photos: PhotoRecord[] }) {
  const groups = groupPhotosByType(photos);

  if (photos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{copy.photos.empty}</p>
    );
  }

  return (
    <div className="grid gap-6">
      {photoTypeValues.map((type) => {
        const items = groups[type];
        if (items.length === 0) return null;
        const emphasize = EMPHASIZED.has(type);
        return (
          <div key={type} className="grid gap-3">
            <h3
              className={cn(
                "text-base",
                emphasize ? "font-semibold" : "font-medium text-muted-foreground",
              )}
            >
              {copy.photos.types[type]}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((photo) => (
                <figure key={photo.id} className="grid gap-2">
                  {photo.signedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                    <img
                      src={photo.signedUrl}
                      alt={photo.caption ?? copy.photos.types[type]}
                      className="aspect-square w-full rounded-md border object-cover"
                    />
                  ) : (
                    <div className="flex aspect-square items-center justify-center rounded-md border bg-muted text-xs text-muted-foreground">
                      {copy.photos.errors.upload}
                    </div>
                  )}
                  {photo.caption ? (
                    <figcaption className="text-xs text-muted-foreground">
                      {photo.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
