import "server-only";

import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type LaborRoleRow = {
  id: string;
  name: string;
  defaultShareBps: number;
  status: "active" | "archived";
};

type LaborRoleDb = {
  id: string;
  name: string;
  default_share_bps: number;
  status: "active" | "archived";
};

function mapRole(row: LaborRoleDb): LaborRoleRow {
  return {
    id: row.id,
    name: row.name,
    defaultShareBps: row.default_share_bps,
    status: row.status,
  };
}

const ROLE_SELECT = "id, name, default_share_bps, status";

export async function listLaborRoles(options?: {
  includeArchived?: boolean;
}): Promise<LaborRoleRow[]> {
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

  let query = supabase
    .from("labor_roles")
    .select(ROLE_SELECT)
    .eq("workshop_id", workshopId)
    .order("name", { ascending: true });

  if (!options?.includeArchived) {
    query = query.eq("status", "active");
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return (data as LaborRoleDb[]).map(mapRole);
}
