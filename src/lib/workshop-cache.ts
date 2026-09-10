import "server-only";

import { unstable_cache } from "next/cache";

/** Aligns with Client Router Cache `staleTimes.dynamic` (3 minutes). */
export const WORKSHOP_CACHE_REVALIDATE_SECONDS = 180;

/**
 * User-scoped Data Cache wrapper for workshop Supabase reads.
 * Resolve auth outside; pass only serializable key parts + a loader that
 * closes over the access token (runs on miss only).
 */
export function withWorkshopCache<T>(
  keyParts: string[],
  tags: string[],
  loader: () => Promise<T>,
): Promise<T> {
  return unstable_cache(loader, keyParts, {
    tags,
    revalidate: WORKSHOP_CACHE_REVALIDATE_SECONDS,
  })();
}
