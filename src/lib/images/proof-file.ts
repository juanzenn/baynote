/**
 * FormData file field helpers for payment-proof Server Actions.
 * Prefer Blob duck-typing over `instanceof File` — across some Next.js /
 * undici boundaries the value is a Blob-like object that fails instanceof.
 */

export type ProofFileLike = {
  size: number;
  type: string;
  name?: string;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

export function getProofFileFromFormData(
  formData: FormData,
  field = "proof",
): ProofFileLike | null {
  const value = formData.get(field);
  if (value == null || typeof value === "string") {
    return null;
  }

  const candidate = value as Partial<ProofFileLike>;
  if (
    typeof candidate.size !== "number" ||
    candidate.size <= 0 ||
    typeof candidate.arrayBuffer !== "function"
  ) {
    return null;
  }

  return {
    size: candidate.size,
    type: typeof candidate.type === "string" ? candidate.type : "",
    name: typeof candidate.name === "string" ? candidate.name : undefined,
    arrayBuffer: () => candidate.arrayBuffer!(),
  };
}

export async function proofFileBytes(
  file: ProofFileLike,
): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
