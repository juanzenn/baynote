import imageCompression from "browser-image-compression";

import { copy } from "@/lib/copy";

export const ACCEPTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
] as const;

export type AcceptedImageMime = (typeof ACCEPTED_IMAGE_MIME_TYPES)[number];

const IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
] as const;

/** MIME types plus extensions so iOS Photos / Safari include HEIC in the picker. */
export const IMAGE_ACCEPT_ATTR = [
  ...ACCEPTED_IMAGE_MIME_TYPES,
  ...IMAGE_EXTENSIONS,
].join(",");

const MAX_EDGE_PX = 2000;
const MAX_SIZE_MB = 2;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

const HEIC_EXTENSIONS = [".heic", ".heif"];
const HEIC_MIME_TYPES = [
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
];
const HEIC_FTYP_BRANDS = [
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "mif1",
  "msf1",
];

export type SniffedImageKind = "jpeg" | "png" | "webp" | "heic";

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

export function hasAcceptedImageExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function isHeicLikeFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (HEIC_MIME_TYPES.includes(mime)) {
    return true;
  }
  // Some phones omit MIME and only set the extension.
  const name = file.name.toLowerCase();
  return HEIC_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * iPhone Photos often sends HEIC as `image/jpeg` / `image.jpeg`, or with an
 * empty MIME. Sniff the ISO-BMFF `ftyp` box (and JPEG/PNG/WebP magic) so we
 * convert instead of rejecting or compressing a container the canvas cannot read.
 */
export function sniffImageKind(bytes: Uint8Array): SniffedImageKind | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (bytes.length >= 12) {
    const riff = latin1(bytes, 0, 4);
    const webp = latin1(bytes, 8, 12);
    if (riff === "RIFF" && webp === "WEBP") {
      return "webp";
    }

    if (latin1(bytes, 4, 8) === "ftyp") {
      const brands = latin1(bytes, 8, Math.min(bytes.length, 32)).toLowerCase();
      if (brands.includes("avif") || brands.includes("avis")) {
        return null;
      }
      if (HEIC_FTYP_BRANDS.some((brand) => brands.includes(brand))) {
        return "heic";
      }
    }
  }
  return null;
}

function latin1(bytes: Uint8Array, start: number, end: number): string {
  return Array.from(bytes.subarray(start, end), (b) =>
    String.fromCharCode(b),
  ).join("");
}

function normalizeJpegName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "foto";
  return `${base}.jpg`;
}

function fileFromBlob(blob: Blob, name: string, type: string): File {
  return new File([blob], name, { type, lastModified: Date.now() });
}

async function convertHeicToJpeg(file: File): Promise<File> {
  // Next.js-friendly WASM worker first; CSP/no-worker build is the iOS fallback.
  try {
    const { heicTo } = await import("heic-to/next");
    const blob = await heicTo({
      blob: file,
      type: "image/jpeg",
      quality: 0.92,
    });
    return fileFromBlob(blob, normalizeJpegName(file.name), "image/jpeg");
  } catch {
    const { heicTo } = await import("heic-to/csp");
    const blob = await heicTo({
      blob: file,
      type: "image/jpeg",
      quality: 0.92,
    });
    return fileFromBlob(blob, normalizeJpegName(file.name), "image/jpeg");
  }
}

const compressionOptions = {
  maxSizeMB: MAX_SIZE_MB,
  maxWidthOrHeight: MAX_EDGE_PX,
  fileType: "image/jpeg" as const,
  initialQuality: 0.85,
};

async function compressToJpeg(file: File): Promise<File> {
  try {
    return await imageCompression(file, {
      ...compressionOptions,
      useWebWorker: true,
    });
  } catch {
    // iOS Safari sometimes fails the compression worker; retry on the main thread.
    return await imageCompression(file, {
      ...compressionOptions,
      useWebWorker: false,
    });
  }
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
  const header = new Uint8Array(await input.slice(0, 32).arrayBuffer());
  const sniffed = sniffImageKind(header);
  const mime = input.type.toLowerCase();
  const heicLike = isHeicLikeFile(input) || sniffed === "heic";

  if (
    !heicLike &&
    !isAcceptedImageMime(mime) &&
    !hasAcceptedImageExtension(input.name) &&
    sniffed !== "jpeg" &&
    sniffed !== "png" &&
    sniffed !== "webp"
  ) {
    throw new WorkshopImageError(copy.photos.errors.notImage);
  }

  let working: File = input;
  let convertedHeic = false;

  if (heicLike) {
    try {
      working = await convertHeicToJpeg(input);
      convertedHeic = true;
    } catch {
      // Safari can sometimes decode HEIC onto a canvas; try compressing as-is.
      working = input;
    }
  }

  let compressed: File;
  try {
    compressed = await compressToJpeg(working);
  } catch {
    throw new WorkshopImageError(
      heicLike && !convertedHeic
        ? copy.photos.errors.convertFailed
        : copy.photos.errors.compressFailed,
    );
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
