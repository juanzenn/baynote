import imageCompression from "browser-image-compression";

import { copy } from "@/lib/copy";

export const ACCEPTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export type AcceptedImageMime = (typeof ACCEPTED_IMAGE_MIME_TYPES)[number];

export const IMAGE_ACCEPT_ATTR = ACCEPTED_IMAGE_MIME_TYPES.join(",");

const MAX_EDGE_PX = 2000;
const MAX_SIZE_MB = 2;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

const HEIC_EXTENSIONS = [".heic", ".heif"];

export type ProcessedWorkshopImage = {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  originalName: string;
};

export class WorkshopImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkshopImageError";
  }
}

export function isAcceptedImageMime(mime: string): mime is AcceptedImageMime {
  return (ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(
    mime.toLowerCase(),
  );
}

export function isHeicLikeFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (mime === "image/heic" || mime === "image/heif") {
    return true;
  }
  // Some phones omit MIME and only set the extension.
  const name = file.name.toLowerCase();
  return HEIC_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function normalizeJpegName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "foto";
  return `${base}.jpg`;
}

function fileFromBlob(blob: Blob, name: string, type: string): File {
  return new File([blob], name, { type, lastModified: Date.now() });
}

async function convertHeicToJpeg(file: File): Promise<File> {
  // Next.js-friendly build (WASM worker). Dynamic import keeps this client-only.
  const { heicTo } = await import("heic-to/next");
  const blob = await heicTo({
    blob: file,
    type: "image/jpeg",
    quality: 0.92,
  });
  return fileFromBlob(blob, normalizeJpegName(file.name), "image/jpeg");
}

async function readDimensions(file: File): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dims;
  }

  const dataUrl = await imageCompression.getDataUrlFromFile(file);
  const img = await imageCompression.loadImage(dataUrl);
  return { width: img.naturalWidth, height: img.naturalHeight };
}

/**
 * Accept, convert (HEIC/HEIF → JPEG), and compress a workshop photo on the client.
 * Shared by vehicle cover and maintenance record photos.
 */
export async function processWorkshopImage(
  input: File,
): Promise<ProcessedWorkshopImage> {
  const mime = input.type.toLowerCase();
  const heicLike = isHeicLikeFile(input);

  if (!heicLike && !isAcceptedImageMime(mime)) {
    throw new WorkshopImageError(copy.photos.errors.notImage);
  }

  let working: File = input;

  if (heicLike) {
    try {
      working = await convertHeicToJpeg(input);
    } catch {
      throw new WorkshopImageError(copy.photos.errors.convertFailed);
    }
  }

  let compressed: File;
  try {
    compressed = await imageCompression(working, {
      maxSizeMB: MAX_SIZE_MB,
      maxWidthOrHeight: MAX_EDGE_PX,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.85,
    });
  } catch {
    throw new WorkshopImageError(copy.photos.errors.compressFailed);
  }

  // Force JPEG output for Storage MIME allow-list.
  if (compressed.type !== "image/jpeg") {
    compressed = fileFromBlob(
      compressed,
      normalizeJpegName(compressed.name || working.name),
      "image/jpeg",
    );
  } else if (!compressed.name.toLowerCase().endsWith(".jpg")) {
    compressed = new File([compressed], normalizeJpegName(compressed.name), {
      type: "image/jpeg",
      lastModified: compressed.lastModified,
    });
  }

  if (compressed.size > MAX_SIZE_BYTES) {
    throw new WorkshopImageError(copy.photos.errors.tooLarge);
  }

  let width = 0;
  let height = 0;
  try {
    const dims = await readDimensions(compressed);
    width = dims.width;
    height = dims.height;
  } catch {
    // Preview still works without dimensions.
  }

  const previewUrl = URL.createObjectURL(compressed);

  return {
    file: compressed,
    previewUrl,
    width,
    height,
    originalName: input.name,
  };
}

export function revokeProcessedPreview(image: ProcessedWorkshopImage | null) {
  if (image?.previewUrl) {
    URL.revokeObjectURL(image.previewUrl);
  }
}
