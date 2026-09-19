"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteRecordPhoto } from "@/lib/actions/photos";
import { copy } from "@/lib/copy";
import {
  groupPhotosByType,
  photoTypeValues,
  type PhotoRecord,
} from "@/lib/photo-shared";
import { cn } from "@/lib/utils";

const EMPHASIZED = new Set(["before", "after"]);

export function RecordPhotoGallery({
  photos,
  editable,
}: {
  photos: PhotoRecord[];
  editable: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = useState<PhotoRecord | null>(null);
  const groups = groupPhotosByType(photos);

  if (photos.length === 0) {
    return (
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">{copy.photos.empty}</p>
        <p className="text-sm text-muted-foreground">{copy.empty.photosHint}</p>
      </div>
    );
  }

  return (
    <>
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
                  emphasize
                    ? "font-semibold"
                    : "font-medium text-muted-foreground",
                )}
              >
                {copy.photos.types[type]}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {items.map((photo) => (
                  <figure key={photo.id} className="grid gap-2">
                    <button
                      type="button"
                      className="overflow-hidden rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setActive(photo)}
                      aria-label={copy.photos.openLarger}
                    >
                      {photo.signedUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                        <img
                          src={photo.signedUrl}
                          alt={photo.caption ?? copy.photos.types[type]}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">
                          {copy.photos.errors.upload}
                        </div>
                      )}
                    </button>
                    {photo.caption ? (
                      <figcaption className="text-xs text-muted-foreground">
                        {photo.caption}
                      </figcaption>
                    ) : null}
                    {editable ? (
                      <ConfirmDeleteDialog
                        trigger={
                          <Button type="button" variant="outline" className="h-9">
                            {copy.photos.remove}
                          </Button>
                        }
                        title={copy.photos.removeConfirmTitle}
                        description={copy.photos.removeConfirmBody}
                        actionLabel={copy.photos.removeConfirmAction}
                        onConfirm={async () => {
                          const result = await deleteRecordPhoto(photo.id);
                          if (!result.error) {
                            if (active?.id === photo.id) {
                              setActive(null);
                            }
                            router.refresh();
                          }
                          return result;
                        }}
                      />
                    ) : null}
                  </figure>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog
        open={Boolean(active)}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {active
                ? copy.photos.types[active.photoType]
                : copy.photos.preview}
            </DialogTitle>
          </DialogHeader>
          {active?.signedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
            <img
              src={active.signedUrl}
              alt={active.caption ?? copy.photos.preview}
              className="max-h-[70vh] w-full rounded-md object-contain"
            />
          ) : null}
          {active?.caption ? (
            <p className="text-sm text-muted-foreground">{active.caption}</p>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
