import { updateTag } from "next/cache";

/**
 * Per-workshop Data Cache tags. Always include userId so invalidation
 * never crosses tenants.
 */
export const cacheTags = {
  profile: (userId: string) => `workshop:${userId}:profile`,
  customers: (userId: string) => `workshop:${userId}:customers`,
  vehicles: (userId: string) => `workshop:${userId}:vehicles`,
  records: (userId: string) => `workshop:${userId}:records`,
  dashboard: (userId: string) => `workshop:${userId}:dashboard`,
} as const;

export type WorkshopCacheScope = keyof typeof cacheTags;

export const ALL_WORKSHOP_CACHE_SCOPES = Object.keys(
  cacheTags,
) as WorkshopCacheScope[];

/** Read-your-writes invalidation from Server Actions (Next.js 16 `updateTag`). */
export function invalidateWorkshopCache(
  userId: string,
  ...scopes: WorkshopCacheScope[]
) {
  for (const scope of scopes) {
    updateTag(cacheTags[scope](userId));
  }
}
