import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import {
  formatRecordMoneyDisplay,
  recordCostSummary,
} from "@/lib/calculations/summary";
import { getSupabasePublicEnv } from "@/lib/env";
import {
  listVehicleMaintenanceRecords,
  type MaintenanceRecordRow,
} from "@/lib/maintenance";
import { centsToDollarString } from "@/lib/money";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

export type TimelineItem = MaintenanceRecordRow & {
  photoCount: number;
  totalCents: number;
  /** Completed: `$x.xx`; otherwise `—` */
  totalDisplay: string;
};

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

async function loadVehicleTimeline(
  userId: string,
  accessToken: string,
  vehicleId: string,
  records: MaintenanceRecordRow[],
): Promise<TimelineItem[]> {
  if (records.length === 0) {
    return [];
  }

  const supabase = createAuthedClient(accessToken);

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("parts_markup_bps")
    .eq("id", userId)
    .maybeSingle();
  const markupBps = profileRow?.parts_markup_bps ?? 0;
  const ids = records.map((r) => r.id);

  const [{ data: photoRows }, { data: partRows }, { data: laborRows }] =
    await Promise.all([
      supabase
        .from("photos")
        .select("maintenance_record_id")
        .eq("user_id", userId)
        .in("maintenance_record_id", ids),
      supabase
        .from("parts")
        .select("quantity, unit_cost_cents, maintenance_record_id")
        .eq("user_id", userId)
        .in("maintenance_record_id", ids),
      supabase
        .from("labor_entries")
        .select("duration_minutes, hourly_rate_cents, maintenance_record_id")
        .eq("user_id", userId)
        .in("maintenance_record_id", ids),
    ]);

  const photoCount = new Map<string, number>();
  for (const row of photoRows ?? []) {
    const id = row.maintenance_record_id as string;
    photoCount.set(id, (photoCount.get(id) ?? 0) + 1);
  }

  const partsByRecord = new Map<
    string,
    { quantity: string; unitCostCents: number }[]
  >();
  for (const row of partRows ?? []) {
    const id = row.maintenance_record_id as string;
    const list = partsByRecord.get(id) ?? [];
    list.push({
      quantity: String(row.quantity),
      unitCostCents: row.unit_cost_cents as number,
    });
    partsByRecord.set(id, list);
  }

  const laborByRecord = new Map<
    string,
    { durationMinutes: number; hourlyRateCents: number }[]
  >();
  for (const row of laborRows ?? []) {
    const id = row.maintenance_record_id as string;
    const list = laborByRecord.get(id) ?? [];
    list.push({
      durationMinutes: row.duration_minutes as number,
      hourlyRateCents: row.hourly_rate_cents as number,
    });
    laborByRecord.set(id, list);
  }

  return records.map((record) => {
    const summary = recordCostSummary(
      partsByRecord.get(record.id) ?? [],
      laborByRecord.get(record.id) ?? [],
      markupBps,
    );
    return {
      ...record,
      photoCount: photoCount.get(record.id) ?? 0,
      totalCents: summary.total,
      totalDisplay: formatRecordMoneyDisplay(
        record.status,
        summary.total,
        formatUsd,
      ),
    };
  });
}

export async function listVehicleTimeline(
  vehicleId: string,
): Promise<TimelineItem[]> {
  if (!getSupabasePublicEnv()) {
    return [];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;
  // Records list is itself Data-Cached; compose under a timeline entry.
  const records = await listVehicleMaintenanceRecords(vehicleId);
  if (records.length === 0) {
    return [];
  }

  return withWorkshopCache(
    ["vehicle-timeline", user.id, vehicleId],
    [cacheTags.vehicles(user.id), cacheTags.records(user.id)],
    () => loadVehicleTimeline(user.id, accessToken, vehicleId, records),
  );
}

export function latestCompletedService(
  items: TimelineItem[],
): TimelineItem | null {
  return items.find((item) => item.status === "completed") ?? null;
}
