import "server-only";

import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type LaborRow = {
  id: string;
  maintenanceRecordId: string;
  description: string;
  durationMinutes: number;
  hourlyRateCents: number;
  notes: string | null;
  sortOrder: number;
};

type LaborDbRow = {
  id: string;
  maintenance_record_id: string;
  description: string;
  duration_minutes: number;
  hourly_rate_cents: number;
  notes: string | null;
  sort_order: number;
};

function mapLabor(row: LaborDbRow): LaborRow {
  return {
    id: row.id,
    maintenanceRecordId: row.maintenance_record_id,
    description: row.description,
    durationMinutes: row.duration_minutes,
    hourlyRateCents: row.hourly_rate_cents,
    notes: row.notes,
    sortOrder: row.sort_order,
  };
}

const LABOR_SELECT =
  "id, maintenance_record_id, description, duration_minutes, hourly_rate_cents, notes, sort_order";

export async function listRecordLabor(
  recordId: string,
): Promise<LaborRow[]> {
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
    .from("labor_entries")
    .select(LABOR_SELECT)
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return (data as LaborDbRow[]).map(mapLabor);
}
