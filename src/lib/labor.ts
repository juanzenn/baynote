import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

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

async function loadRecordLabor(
  userId: string,
  accessToken: string,
  recordId: string,
): Promise<LaborRow[]> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase
    .from("labor_entries")
    .select(LABOR_SELECT)
    .eq("user_id", userId)
    .eq("maintenance_record_id", recordId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return (data as LaborDbRow[]).map(mapLabor);
}

export async function listRecordLabor(recordId: string): Promise<LaborRow[]> {
  if (!getSupabasePublicEnv()) {
    return [];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["record-labor", user.id, recordId],
    [cacheTags.records(user.id)],
    () => loadRecordLabor(user.id, accessToken, recordId),
  );
}
