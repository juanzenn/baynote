import "server-only";

import { updateTag } from "next/cache";

/**
 * Workshop-scoped Data Cache tags for authorization-safe aggregates
 * (counts/lists shared by all members of a workshop).
 *
 * Tags invalidate data only — they do not enforce access. Membership is
 * checked every request outside the cache (`getWorkshopLoaderSession`).
 *
 * Local `next dev` Data Cache behavior is not a reliable stand-in for
 * production; verify hit/miss + `updateTag` on a deployed preview after ship.
 */

/** Stable Data Cache tag keys for workshop-scoped reads. */
export type WorkshopDataKey =
  | "customers"
  | "vehicles"
  | "upcoming"
  | "recent-jobs"
  | `jobs-month:${string}`;

export function workshopTag(
  workshopId: string,
  key: WorkshopDataKey,
): string {
  return `workshop:${workshopId}:${key}`;
}

/** `yyyy-mm` segment for the jobs-this-month tag/key. */
export function jobsMonthKey(
  todayIso = new Date().toISOString().slice(0, 10),
): `jobs-month:${string}` {
  return `jobs-month:${todayIso.slice(0, 7)}`;
}

/**
 * Immediate tag expiry from Server Actions (read-your-own-writes).
 * Prefer this over `revalidateTag` for mutation paths.
 */
export function updateWorkshopData(
  workshopId: string,
  ...keys: WorkshopDataKey[]
) {
  for (const key of keys) {
    updateTag(workshopTag(workshopId, key));
  }
}
