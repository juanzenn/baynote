import { describe, expect, it } from "vitest";

import {
  getProofFileFromFormData,
  proofFileBytes,
} from "@/lib/images/proof-file";

describe("getProofFileFromFormData", () => {
  it("returns null for missing or empty values", () => {
    const empty = new FormData();
    expect(getProofFileFromFormData(empty)).toBeNull();

    const blank = new FormData();
    blank.set("proof", new File([], "empty.jpg", { type: "image/jpeg" }));
    expect(getProofFileFromFormData(blank)).toBeNull();
  });

  it("accepts a File and reads its bytes", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
    const formData = new FormData();
    formData.set(
      "proof",
      new File([bytes], "shot.jpg", { type: "image/jpeg" }),
    );
    const proof = getProofFileFromFormData(formData);
    expect(proof).not.toBeNull();
    expect(proof!.size).toBe(3);
    expect(proof!.type).toBe("image/jpeg");
    await expect(proofFileBytes(proof!)).resolves.toEqual(bytes);
  });
});
