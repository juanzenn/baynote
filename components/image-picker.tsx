"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { copy } from "@/lib/copy";
import {
  IMAGE_ACCEPT_ATTR,
  processWorkshopImage,
  revokeProcessedPreview,
  WorkshopImageError,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { cn } from "@/lib/utils";

type ImagePickerProps = {
  label?: string;
  value: ProcessedWorkshopImage | null;
  onChange: (image: ProcessedWorkshopImage | null) => void;
  disabled?: boolean;
  className?: string;
  /** When true, show remove control even without a preview (caller clears remote cover). */
  onRemoveExisting?: () => void;
  hasExisting?: boolean;
};

export function ImagePicker({
  label = copy.photos.pick,
  value,
  onChange,
  disabled = false,
  className,
  onRemoveExisting,
  hasExisting = false,
}: ImagePickerProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const processed = await processWorkshopImage(file);
      revokeProcessedPreview(value);
      onChange(processed);
    } catch (err) {
      const message =
        err instanceof WorkshopImageError
          ? err.message
          : copy.photos.errors.notImage;
      setError(message);
      onChange(null);
    } finally {
      setBusy(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  function clearLocal() {
    revokeProcessedPreview(value);
    onChange(null);
    setError(null);
  }

  const showPreview = Boolean(value?.previewUrl);
  const canRemove = showPreview || hasExisting;

  return (
    <div className={cn("grid gap-3", className)}>
      <div className="grid gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={IMAGE_ACCEPT_ATTR}
          disabled={disabled || busy}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
          }}
        />
        {busy ? (
          <p className="text-sm text-muted-foreground">{copy.photos.processing}</p>
        ) : null}
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {showPreview ? (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">{copy.photos.preview}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- blob preview URLs */}
          <img
            src={value!.previewUrl}
            alt={copy.photos.preview}
            className="max-h-56 w-full rounded-lg border object-contain bg-muted/40"
          />
        </div>
      ) : null}

      {canRemove ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={disabled || busy}
            onClick={() => {
              clearLocal();
              onRemoveExisting?.();
            }}
          >
            {copy.photos.remove}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
