"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uploadRecordPhotos } from "@/lib/actions/photos";
import { copy } from "@/lib/copy";
import {
  IMAGE_ACCEPT_ATTR,
  processWorkshopImage,
  revokeProcessedPreview,
  WorkshopImageError,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { uploadFilesSequentially } from "@/lib/images/safe-upload";
import { MAX_PHOTOS_PER_RECORD } from "@/lib/supabase/storage";
import { photoTypeValues, type PhotoType } from "@/lib/photo-shared";
import { cn } from "@/lib/utils";

type PendingPhoto = ProcessedWorkshopImage & { key: string };

export function RecordPhotoUploader({
  recordId,
  currentCount,
  emphasized = true,
}: {
  recordId: string;
  currentCount: number;
  emphasized?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [photoType, setPhotoType] = useState<PhotoType>("before");
  const [caption, setCaption] = useState("");
  const [queue, setQueue] = useState<PendingPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remaining = MAX_PHOTOS_PER_RECORD - currentCount;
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
        next.push({ ...processed, key: `${file.name}-${file.size}-${i}-${Date.now()}` });
      } catch (err) {
        const message =
          err instanceof WorkshopImageError
            ? err.message
            : copy.photos.errors.notImage;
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
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${inputId}-type`}>{copy.photos.typeLabel}</Label>
          <Select
            value={photoType}
            onValueChange={(value) => setPhotoType(value as PhotoType)}
            disabled={pending || busy || atMax}
          >
            <SelectTrigger id={`${inputId}-type`} className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {photoTypeValues.map((value) => (
                <SelectItem key={value} value={value}>
                  <span
                    className={cn(
                      emphasized &&
                        (value === "before" || value === "after") &&
                        "font-medium",
                    )}
                  >
                    {copy.photos.types[value]}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${inputId}-caption`}>{copy.photos.caption}</Label>
          <Input
            id={`${inputId}-caption`}
            className="h-10"
            value={caption}
            placeholder={copy.photos.captionPlaceholder}
            onChange={(event) => setCaption(event.target.value)}
            disabled={pending || busy || atMax}
          />
        </div>
      </div>

      {atMax ? (
        <p className="text-sm text-muted-foreground">{copy.photos.maxReached}</p>
      ) : (
        <div className="grid gap-2">
          <Label htmlFor={inputId}>{copy.photos.add}</Label>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={IMAGE_ACCEPT_ATTR}
            multiple
            disabled={pending || busy}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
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
      )}

      {queue.length > 0 ? (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">{copy.photos.preview}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {queue.map((item) => (
              <div key={item.key} className="grid gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob preview */}
                <img
                  src={item.previewUrl}
                  alt={item.originalName}
                  className="aspect-square w-full rounded-md border object-cover"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  onClick={() => removeQueued(item.key)}
                  disabled={pending}
                >
                  {copy.photos.remove}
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
                        data.set("photoType", photoType);
                        if (caption.trim()) {
                          data.set("caption", caption.trim());
                        }
                        data.append("files", file, file.name);
                        return uploadRecordPhotos(recordId, data);
                      },
                      copy.photos.errors.upload,
                    );
                  if (uploaded === 0) {
                    toast.error(copy.photos.errors.upload);
                    return;
                  }
                  if (failed > 0) {
                    toast.message(
                      copy.photos.uploadPartial(uploaded, queue.length),
                    );
                  } else {
                    toast.success(copy.photos.uploadSuccess(uploaded));
                  }
                  if (maxReached) {
                    toast.message(copy.photos.maxReached);
                  }
                  clearQueue();
                  setCaption("");
                  router.refresh();
                });
              }}
            >
              {pending ? copy.common.loading : copy.photos.confirm}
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
