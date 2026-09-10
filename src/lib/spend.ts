import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { recordCostSummary } from "@/lib/calculations/summary";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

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

async function sumCompletedTotals(
  supabase: SupabaseClient,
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

async function loadVehicleCompletedSpendCents(
  userId: string,
  accessToken: string,
  vehicleId: string,
): Promise<number> {
  const supabase = createAuthedClient(accessToken);

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("parts_markup_bps")
    .eq("id", userId)
    .maybeSingle();
  const markupBps = profileRow?.parts_markup_bps ?? 0;

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("user_id", userId)
    .eq("vehicle_id", vehicleId)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, userId, ids, markupBps);
}

async function loadCustomerCompletedSpendCents(
  userId: string,
  accessToken: string,
  customerId: string,
): Promise<number> {
  const supabase = createAuthedClient(accessToken);

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("parts_markup_bps")
    .eq("id", userId)
    .maybeSingle();
  const markupBps = profileRow?.parts_markup_bps ?? 0;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id")
    .eq("user_id", userId)
    .eq("customer_id", customerId);

  const vehicleIds = (vehicles ?? []).map((v) => v.id as string);
  if (vehicleIds.length === 0) {
    return 0;
  }

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("user_id", userId)
    .in("vehicle_id", vehicleIds)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, userId, ids, markupBps);
}

/**
 * Sum of completed record totals for a vehicle (derived, not stored).
 */
export async function getVehicleCompletedSpendCents(
  vehicleId: string,
): Promise<number> {
  if (!getSupabasePublicEnv()) {
    return 0;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return 0;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["vehicle-spend", user.id, vehicleId],
    [cacheTags.vehicles(user.id), cacheTags.records(user.id)],
    () => loadVehicleCompletedSpendCents(user.id, accessToken, vehicleId),
  );
}

/**
 * Sum of completed record totals across all vehicles for a customer.
 */
export async function getCustomerCompletedSpendCents(
  customerId: string,
): Promise<number> {
  if (!getSupabasePublicEnv()) {
    return 0;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return 0;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["customer-spend", user.id, customerId],
    [cacheTags.customers(user.id), cacheTags.records(user.id)],
    () => loadCustomerCompletedSpendCents(user.id, accessToken, customerId),
  );
}
