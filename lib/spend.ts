import "server-only";

import { cache } from "react";

import { recordCostSummary } from "@/lib/calculations/summary";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getWorkshopProfile } from "@/lib/profile";

type PartDb = {
  quantity: string | number;
  unit_cost_cents: number;
  maintenance_record_id: string;
};

type LaborDb = {
  duration_minutes: number;
  hourly_rate_cents: number;
  maintenance_record_id: string;
};

function qtyString(value: string | number): string {
  return typeof value === "number" ? String(value) : value;
}

/**
 * Sum of completed record totals for a vehicle (derived, not stored).
 */
export const getVehicleCompletedSpendCents = cache(
  async function getVehicleCompletedSpendCents(
    vehicleId: string,
  ): Promise<number> {
  if (!getSupabasePublicEnv()) {
    return 0;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return 0;
  }

  const profile = await getWorkshopProfile();
  const markupBps = profile?.partsMarkupBps ?? 0;

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("user_id", user.id)
    .eq("vehicle_id", vehicleId)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, user.id, ids, markupBps);
});

/**
 * Sum of completed record totals across all vehicles for a customer.
 */
export const getCustomerCompletedSpendCents = cache(
  async function getCustomerCompletedSpendCents(
    customerId: string,
  ): Promise<number> {
  if (!getSupabasePublicEnv()) {
    return 0;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return 0;
  }

  const profile = await getWorkshopProfile();
  const markupBps = profile?.partsMarkupBps ?? 0;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id")
    .eq("user_id", user.id)
    .eq("customer_id", customerId);

  const vehicleIds = (vehicles ?? []).map((v) => v.id as string);
  if (vehicleIds.length === 0) {
    return 0;
  }

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("user_id", user.id)
    .in("vehicle_id", vehicleIds)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, user.id, ids, markupBps);
});

async function sumCompletedTotals(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  recordIds: string[],
  markupBps: number,
): Promise<number> {
  const [{ data: parts }, { data: labor }] = await Promise.all([
    supabase
      .from("parts")
      .select("quantity, unit_cost_cents, maintenance_record_id")
      .eq("user_id", userId)
      .in("maintenance_record_id", recordIds),
    supabase
      .from("labor_entries")
      .select("duration_minutes, hourly_rate_cents, maintenance_record_id")
      .eq("user_id", userId)
      .in("maintenance_record_id", recordIds),
  ]);

  const partsByRecord = new Map<string, PartDb[]>();
  for (const row of (parts ?? []) as PartDb[]) {
    const list = partsByRecord.get(row.maintenance_record_id) ?? [];
    list.push(row);
    partsByRecord.set(row.maintenance_record_id, list);
  }

  const laborByRecord = new Map<string, LaborDb[]>();
  for (const row of (labor ?? []) as LaborDb[]) {
    const list = laborByRecord.get(row.maintenance_record_id) ?? [];
    list.push(row);
    laborByRecord.set(row.maintenance_record_id, list);
  }

  let total = 0;
  for (const id of recordIds) {
    const partLines = (partsByRecord.get(id) ?? []).map((p) => ({
      quantity: qtyString(p.quantity),
      unitCostCents: p.unit_cost_cents,
    }));
    const laborLines = (laborByRecord.get(id) ?? []).map((l) => ({
      durationMinutes: l.duration_minutes,
      hourlyRateCents: l.hourly_rate_cents,
    }));
    total += recordCostSummary(partLines, laborLines, markupBps).total;
  }
  return total;
}
