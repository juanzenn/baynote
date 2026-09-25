import "server-only";

import { updateTag } from "next/cache";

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

export function jobsMonthKey(
  todayIso = new Date().toISOString().slice(0, 10),
): `jobs-month:${string}` {
  return `jobs-month:${todayIso.slice(0, 7)}`;
}

export function updateWorkshopData(
  workshopId: string,
  ...keys: WorkshopDataKey[]
) {
  for (const key of keys) {
    updateTag(workshopTag(workshopId, key));
  }
}
