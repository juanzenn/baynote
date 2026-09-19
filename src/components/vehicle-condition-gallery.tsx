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
import { deleteVehicleConditionPhoto } from "@/lib/actions/vehicle-photos";
import { copy } from "@/lib/copy";
import type { VehicleConditionPhoto } from "@/lib/vehicle-photos";

export function VehicleConditionGallery({
  photos,
  editable,
}: {
  photos: VehicleConditionPhoto[];
  editable: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = useState<VehicleConditionPhoto | null>(null);

  if (photos.length === 0) {
    return (
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">
          {copy.vehicles.conditionPhotos.empty}
        </p>
        <p className="text-sm text-muted-foreground">
          {copy.vehicles.conditionPhotos.hint}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((photo) => (
          <figure key={photo.id} className="grid gap-2">
            <button
              type="button"
              className="overflow-hidden border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setActive(photo)}
              aria-label={copy.vehicles.conditionPhotos.openLarger}
            >
              {photo.signedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                <img
                  src={photo.signedUrl}
                  alt={
                    photo.caption ?? copy.vehicles.conditionPhotos.section
                  }
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">
                  {copy.vehicles.conditionPhotos.errors.upload}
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
                    {copy.vehicles.conditionPhotos.remove}
                  </Button>
                }
                title={copy.vehicles.conditionPhotos.removeConfirmTitle}
                description={copy.vehicles.conditionPhotos.removeConfirmBody}
                actionLabel={copy.vehicles.conditionPhotos.removeConfirmAction}
                fallbackError={copy.vehicles.conditionPhotos.errors.remove}
                onConfirm={async () => {
                  const result = await deleteVehicleConditionPhoto(photo.id);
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

      <Dialog
        open={Boolean(active)}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {copy.vehicles.conditionPhotos.section}
            </DialogTitle>
          </DialogHeader>
          {active?.signedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
            <img
              src={active.signedUrl}
              alt={
                active.caption ?? copy.vehicles.conditionPhotos.section
              }
              className="max-h-[70vh] w-full object-contain"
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
