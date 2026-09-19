/**
 * Server Actions throw (instead of returning `{ error }`) when Next.js rejects
 * the request body as too large. That uncaught throw is what replaces the
 * vehicle/job form with `error.tsx` ("Algo salió mal"). Swallow it and keep
 * the in-progress form on screen.
 */
export async function catchActionError<T>(
  run: () => Promise<T>,
  fallback: string,
): Promise<T | { error: string }> {
  try {
    return await run();
  } catch {
    return { error: fallback };
  }
}

type UploadOneResult = {
  error?: string;
  uploaded?: number;
  maxReached?: boolean;
};

/**
 * One processed JPEG per Server Action so a batch of iPhone photos cannot
 * exceed `experimental.serverActions.bodySizeLimit` (or Vercel's ~4.5MB cap).
 */
export async function uploadFilesSequentially(
  files: File[],
  uploadOne: (file: File) => Promise<UploadOneResult>,
  fallback: string,
): Promise<{ uploaded: number; failed: number; maxReached: boolean }> {
  let uploaded = 0;
  let failed = 0;
  let maxReached = false;

  for (const file of files) {
    let result: UploadOneResult;
    try {
      result = await uploadOne(file);
    } catch {
      result = { error: fallback };
    }
    if (result.maxReached) {
      maxReached = true;
    }
    if (result.error && !result.uploaded) {
      failed += 1;
      continue;
    }
    uploaded += result.uploaded ?? 1;
  }

  return { uploaded, failed, maxReached };
}
