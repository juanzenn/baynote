import { updateTag } from "next/cache";

/**
 * Per-workshop Data Cache tags. Always include userId so invalidation
 * never crosses tenants.
 */
export const cacheTags = {
  profile: (userId: string) => `workshop:${userId}:profile`,
  customers: (userId: string) => `workshop:${userId}:customers`,
  dashboard: (userId: string) => `workshop:${userId}:dashboard`,
} as const;

export type WorkshopCacheScope = keyof typeof cacheTags;

/** Read-your-writes invalidation from Server Actions (Next.js 16 `updateTag`). */
export function invalidateWorkshopCache(
  userId: string,
  ...scopes: WorkshopCacheScope[]
) {
  for (const scope of scopes) {
    updateTag(cacheTags[scope](userId));
  }
}
