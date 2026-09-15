import "server-only";

import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { formatQuantityFromMillis, parseQuantityMillis } from "@/lib/calculations/quantity";
import { lookupWorkshopId } from "@/lib/workshop";

export type PartRow = {
  id: string;
  maintenanceRecordId: string;
  name: string;
  partNumber: string | null;
  brand: string | null;
  /** Decimal string with up to 3 places, e.g. "1.5" */
  quantity: string;
  unitCostCents: number;
  /** Per-line markup in basis points */
  markupBps: number;
  /** Flat delivery cost for the line in cents */
  deliveryCostCents: number;
  notes: string | null;
  sortOrder: number;
};

type PartDbRow = {
  id: string;
  maintenance_record_id: string;
  name: string;
  part_number: string | null;
  brand: string | null;
  quantity: string | number;
  unit_cost_cents: number;
  markup_bps: number;
  delivery_cost_cents: number;
  notes: string | null;
  sort_order: number;
};

function normalizeQuantity(value: string | number): string {
  const raw = typeof value === "number" ? String(value) : value;
  const millis = parseQuantityMillis(raw);
  if (millis === null) {
    return raw;
  }
  return formatQuantityFromMillis(millis);
}

function mapPart(row: PartDbRow): PartRow {
  return {
    id: row.id,
    maintenanceRecordId: row.maintenance_record_id,
    name: row.name,
    partNumber: row.part_number,
    brand: row.brand,
    quantity: normalizeQuantity(row.quantity),
    unitCostCents: row.unit_cost_cents,
    markupBps: row.markup_bps,
    deliveryCostCents: row.delivery_cost_cents,
    notes: row.notes,
    sortOrder: row.sort_order,
  };
}

const PART_SELECT =
  "id, maintenance_record_id, name, part_number, brand, quantity, unit_cost_cents, markup_bps, delivery_cost_cents, notes, sort_order";

export async function listRecordParts(
  recordId: string,
): Promise<PartRow[]> {
  if (!getSupabasePublicEnv()) {
    return [];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return [];
  }

  const { data, error } = await supabase
    .from("parts")
    .select(PART_SELECT)
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return (data as PartDbRow[]).map(mapPart);
}
