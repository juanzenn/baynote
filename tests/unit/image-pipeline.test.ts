import { describe, expect, it, vi } from "vitest";

import { copy } from "@/lib/copy";
import {
  ACCEPTED_IMAGE_MIME_TYPES,
  hasAcceptedImageExtension,
  isAcceptedImageMime,
  isHeicLikeFile,
  sniffImageKind,
  WorkshopImageError,
} from "@/lib/images/process";
import {
  catchActionError,
  uploadFilesSequentially,
} from "@/lib/images/safe-upload";
import nextConfig from "../../next.config";

function bytesFromAscii(parts: Array<number | string>): Uint8Array {
  const chars: number[] = [];
  for (const part of parts) {
    if (typeof part === "number") {
      chars.push(part);
    } else {
      for (const ch of part) {
        chars.push(ch.charCodeAt(0));
      }
    }
  }
  return Uint8Array.from(chars);
}

describe("workshop image mime helpers", () => {
  it("accepts jpeg, png, webp, heic, heif, and live-photo sequences", () => {
    for (const mime of ACCEPTED_IMAGE_MIME_TYPES) {
      expect(isAcceptedImageMime(mime)).toBe(true);
    }
    expect(isAcceptedImageMime("image/heic-sequence")).toBe(true);
  });

  it("rejects non-image mime types", () => {
    expect(isAcceptedImageMime("application/pdf")).toBe(false);
    expect(isAcceptedImageMime("video/mp4")).toBe(false);
    expect(isAcceptedImageMime("text/plain")).toBe(false);
    expect(isAcceptedImageMime("")).toBe(false);
  });

  it("accepts common image extensions when iOS omits MIME", () => {
    expect(hasAcceptedImageExtension("image.jpeg")).toBe(true);
    expect(hasAcceptedImageExtension("IMG_1234.JPG")).toBe(true);
    expect(hasAcceptedImageExtension("foto.HEIC")).toBe(true);
    expect(hasAcceptedImageExtension("notes.pdf")).toBe(false);
  });

  it("detects HEIC/HEIF by mime", () => {
    expect(
      isHeicLikeFile(new File([], "a.heic", { type: "image/heic" })),
    ).toBe(true);
    expect(
      isHeicLikeFile(new File([], "a.heif", { type: "image/heif" })),
    ).toBe(true);
    expect(
      isHeicLikeFile(
        new File([], "live.heic", { type: "image/heic-sequence" }),
      ),
    ).toBe(true);
  });

  it("detects HEIC/HEIF by extension when mime is empty", () => {
    expect(isHeicLikeFile(new File([], "foto.HEIC", { type: "" }))).toBe(true);
    expect(isHeicLikeFile(new File([], "foto.heif", { type: "" }))).toBe(true);
    expect(isHeicLikeFile(new File([], "foto.jpg", { type: "" }))).toBe(false);
  });

  it("sniffs iPhone HEIC even when the file claims to be JPEG", () => {
    const heicHeader = bytesFromAscii([0, 0, 0, 24, "ftyp", "heic", 0, 0, 0, 0]);
    expect(sniffImageKind(heicHeader)).toBe("heic");
    // MIME + .jpeg name alone is not enough — iOS often lies about both.
    expect(
      isHeicLikeFile(new File([], "image.jpeg", { type: "image/jpeg" })),
    ).toBe(false);
  });

  it("sniffs HEIF major brand mif1 used by many iPhone stills", () => {
    const header = bytesFromAscii([0, 0, 0, 24, "ftyp", "mif1", "heic"]);
    expect(sniffImageKind(header)).toBe("heic");
  });

  it("does not treat AVIF as HEIC", () => {
    const header = bytesFromAscii([0, 0, 0, 24, "ftyp", "avif"]);
    expect(sniffImageKind(header)).toBeNull();
  });

  it("sniffs JPEG / PNG / WebP magic bytes", () => {
    expect(sniffImageKind(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(
      sniffImageKind(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    ).toBe("png");
    const webp = bytesFromAscii(["RIFF", 0, 0, 0, 0, "WEBP"]);
    expect(sniffImageKind(webp)).toBe("webp");
  });

  it("exposes Spanish not-image copy on WorkshopImageError", () => {
    const err = new WorkshopImageError(copy.photos.errors.notImage);
    expect(err.message).toBe(copy.photos.errors.notImage);
    expect(err.name).toBe("WorkshopImageError");
  });
});

describe("server action upload limit", () => {
  it("raises the default 1MB body cap so processed iPhone JPEGs can post", () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe("4mb");
  });
});

describe("safe photo Server Action helpers", () => {
  it("turns thrown action errors into a Spanish fallback instead of bubbling", async () => {
    const result = await catchActionError(async () => {
      throw new Error("Body exceeded 1 MB limit.");
    }, copy.photos.errors.upload);
    expect(result).toEqual({ error: copy.photos.errors.upload });
  });

  it("uploads one file per action so a batch cannot exceed the body limit", async () => {
    const seen: string[] = [];
    const result = await uploadFilesSequentially(
      [
        new File(["a"], "a.jpg", { type: "image/jpeg" }),
        new File(["b"], "b.jpg", { type: "image/jpeg" }),
      ],
      async (file) => {
        seen.push(file.name);
        return { uploaded: 1 };
      },
      copy.photos.errors.upload,
    );
    expect(seen).toEqual(["a.jpg", "b.jpg"]);
    expect(result).toEqual({ uploaded: 2, failed: 0, maxReached: false });
  });

  it("keeps going after a thrown action so the rest of the queue can save", async () => {
    const uploadOne = vi.fn(async (file: File) => {
      if (file.name === "bad.jpg") {
        throw new Error("Body exceeded 1 MB limit.");
      }
      return { uploaded: 1 };
    });
    const result = await uploadFilesSequentially(
      [
        new File(["a"], "good.jpg", { type: "image/jpeg" }),
        new File(["b"], "bad.jpg", { type: "image/jpeg" }),
        new File(["c"], "also.jpg", { type: "image/jpeg" }),
      ],
      uploadOne,
      copy.photos.errors.upload,
    );
    expect(result.uploaded).toBe(2);
    expect(result.failed).toBe(1);
  });
});
