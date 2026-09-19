"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadVehicleConditionPhotos } from "@/lib/actions/vehicle-photos";
import { copy } from "@/lib/copy";
import {
  IMAGE_ACCEPT_ATTR,
  processWorkshopImage,
  revokeProcessedPreview,
  WorkshopImageError,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { uploadFilesSequentially } from "@/lib/images/safe-upload";
import { MAX_CONDITION_PHOTOS_PER_VEHICLE } from "@/lib/supabase/storage";

type PendingPhoto = ProcessedWorkshopImage & { key: string };

export function VehicleConditionUploader({
  vehicleId,
  currentCount,
}: {
  vehicleId: string;
  currentCount: number;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [caption, setCaption] = useState("");
  const [queue, setQueue] = useState<PendingPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remaining = MAX_CONDITION_PHOTOS_PER_VEHICLE - currentCount;
  const atMax = remaining <= 0;

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || atMax) return;
    setError(null);
    setBusy(true);
    const next: PendingPhoto[] = [];
    const limit = Math.min(fileList.length, remaining - queue.length);

    for (let i = 0; i < limit; i += 1) {
      const file = fileList.item(i);
      if (!file) continue;
      try {
        const processed = await processWorkshopImage(file);
        next.push({
          ...processed,
          key: `${file.name}-${file.size}-${i}-${Date.now()}`,
        });
      } catch (err) {
        const message =
          err instanceof WorkshopImageError
            ? err.message
            : copy.vehicles.conditionPhotos.errors.notImage;
        setError(message);
      }
    }

    setQueue((prev) => [...prev, ...next].slice(0, remaining));
    setBusy(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function clearQueue() {
    queue.forEach((item) => revokeProcessedPreview(item));
    setQueue([]);
  }

  function removeQueued(key: string) {
    setQueue((prev) => {
      const target = prev.find((p) => p.key === key);
      if (target) revokeProcessedPreview(target);
      return prev.filter((p) => p.key !== key);
    });
  }

  return (
    <div className="grid gap-4">
      {atMax ? (
        <p className="text-sm text-muted-foreground">
          {copy.vehicles.conditionPhotos.maxReached}
        </p>
      ) : (
        <>
          <div className="grid gap-2">
            <Label htmlFor={`${inputId}-caption`}>
              {copy.vehicles.conditionPhotos.caption}
            </Label>
            <Input
              id={`${inputId}-caption`}
              className="h-10"
              value={caption}
              placeholder={copy.vehicles.conditionPhotos.captionPlaceholder}
              onChange={(event) => setCaption(event.target.value)}
              disabled={pending || busy}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={inputId}>{copy.vehicles.conditionPhotos.add}</Label>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept={IMAGE_ACCEPT_ATTR}
              multiple
              disabled={pending || busy}
              className="block w-full text-sm file:mr-3 file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
              onChange={(event) => {
                void handleFiles(event.target.files);
              }}
            />
            {busy ? (
              <p className="text-sm text-muted-foreground">
                {copy.photos.processing}
              </p>
            ) : null}
            <InlineError>{error}</InlineError>
          </div>
        </>
      )}

      {queue.length > 0 ? (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            {copy.photos.preview}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {queue.map((item) => (
              <div key={item.key} className="grid gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob preview */}
                <img
                  src={item.previewUrl}
                  alt={item.originalName}
                  className="aspect-square w-full border border-border object-cover"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  onClick={() => removeQueued(item.key)}
                  disabled={pending}
                >
                  {copy.vehicles.conditionPhotos.remove}
                </Button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-10"
              disabled={pending || busy}
              onClick={() => {
                startTransition(async () => {
                  const { uploaded, failed, maxReached } =
                    await uploadFilesSequentially(
                      queue.map((item) => item.file),
                      async (file) => {
                        const data = new FormData();
                        if (caption.trim()) {
                          data.set("caption", caption.trim());
                        }
                        data.append("files", file, file.name);
                        return uploadVehicleConditionPhotos(vehicleId, data);
                      },
                      copy.vehicles.conditionPhotos.errors.upload,
                    );
                  if (uploaded === 0) {
                    toast.error(
                      copy.vehicles.conditionPhotos.errors.upload,
                    );
                    return;
                  }
                  if (failed > 0) {
                    toast.message(
                      copy.vehicles.conditionPhotos.uploadPartial(
                        uploaded,
                        queue.length,
                      ),
                    );
                  } else {
                    toast.success(
                      copy.vehicles.conditionPhotos.uploadSuccess(uploaded),
                    );
                  }
                  if (maxReached) {
                    toast.message(copy.vehicles.conditionPhotos.maxReached);
                  }
                  clearQueue();
                  setCaption("");
                  router.refresh();
                });
              }}
            >
              {pending
                ? copy.common.loading
                : copy.vehicles.conditionPhotos.confirm}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={pending}
              onClick={clearQueue}
            >
              {copy.common.cancel}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
