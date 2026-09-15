import "server-only";

import { recordCostSummary } from "@/lib/calculations/summary";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

type PartDb = {
  quantity: string | number;
  unit_cost_cents: number;
  markup_bps: number;
  delivery_cost_cents: number;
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
export async function getVehicleCompletedSpendCents(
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

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return 0;
  }

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("workshop_id", workshopId)
    .eq("vehicle_id", vehicleId)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, workshopId, ids);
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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return 0;
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return 0;
  }

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id")
    .eq("workshop_id", workshopId)
    .eq("customer_id", customerId);

  const vehicleIds = (vehicles ?? []).map((v) => v.id as string);
  if (vehicleIds.length === 0) {
    return 0;
  }

  const { data: records } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("workshop_id", workshopId)
    .in("vehicle_id", vehicleIds)
    .eq("status", "completed");

  const ids = (records ?? []).map((r) => r.id as string);
  if (ids.length === 0) {
    return 0;
  }

  return sumCompletedTotals(supabase, workshopId, ids);
}

async function sumCompletedTotals(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workshopId: string,
  recordIds: string[],
): Promise<number> {
  const [{ data: parts }, { data: labor }] = await Promise.all([
    supabase
      .from("parts")
      .select(
        "quantity, unit_cost_cents, markup_bps, delivery_cost_cents, maintenance_record_id",
      )
      .eq("workshop_id", workshopId)
      .in("maintenance_record_id", recordIds),
    supabase
      .from("labor_entries")
      .select("duration_minutes, hourly_rate_cents, maintenance_record_id")
      .eq("workshop_id", workshopId)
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
      markupBps: p.markup_bps,
      deliveryCostCents: p.delivery_cost_cents,
    }));
    const laborLines = (laborByRecord.get(id) ?? []).map((l) => ({
      durationMinutes: l.duration_minutes,
      hourlyRateCents: l.hourly_rate_cents,
    }));
    total += recordCostSummary(partLines, laborLines).total;
  }
  return total;
}
