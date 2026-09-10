import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import {
  ACCEPTED_IMAGE_MIME_TYPES,
  isAcceptedImageMime,
  isHeicLikeFile,
  WorkshopImageError,
} from "@/lib/images/process";

describe("workshop image mime helpers", () => {
  it("accepts jpeg, png, webp, heic, and heif", () => {
    for (const mime of ACCEPTED_IMAGE_MIME_TYPES) {
      expect(isAcceptedImageMime(mime)).toBe(true);
    }
  });

  it("rejects non-image mime types", () => {
    expect(isAcceptedImageMime("application/pdf")).toBe(false);
    expect(isAcceptedImageMime("video/mp4")).toBe(false);
    expect(isAcceptedImageMime("text/plain")).toBe(false);
    expect(isAcceptedImageMime("")).toBe(false);
  });

  it("detects HEIC/HEIF by mime", () => {
    expect(
      isHeicLikeFile(new File([], "a.heic", { type: "image/heic" })),
    ).toBe(true);
    expect(
      isHeicLikeFile(new File([], "a.heif", { type: "image/heif" })),
    ).toBe(true);
  });

  it("detects HEIC/HEIF by extension when mime is empty", () => {
    expect(isHeicLikeFile(new File([], "foto.HEIC", { type: "" }))).toBe(true);
    expect(isHeicLikeFile(new File([], "foto.heif", { type: "" }))).toBe(true);
    expect(isHeicLikeFile(new File([], "foto.jpg", { type: "" }))).toBe(false);
  });

  it("exposes Spanish not-image copy on WorkshopImageError", () => {
    const err = new WorkshopImageError(copy.photos.errors.notImage);
    expect(err.message).toBe(copy.photos.errors.notImage);
    expect(err.name).toBe("WorkshopImageError");
  });
});
