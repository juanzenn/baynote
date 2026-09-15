"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  const [pending, startTransition] = useTransition();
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
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9"
                    disabled={pending}
                  >
                    {copy.vehicles.conditionPhotos.remove}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {copy.vehicles.conditionPhotos.removeConfirmTitle}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {copy.vehicles.conditionPhotos.removeConfirmBody}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={(event) => {
                        event.preventDefault();
                        startTransition(async () => {
                          const result = await deleteVehicleConditionPhoto(
                            photo.id,
                          );
                          if (result.error) {
                            toast.error(result.error);
                            return;
                          }
                          toast.success(result.success);
                          if (active?.id === photo.id) {
                            setActive(null);
                          }
                          router.refresh();
                        });
                      }}
                    >
                      {copy.vehicles.conditionPhotos.removeConfirmAction}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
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
