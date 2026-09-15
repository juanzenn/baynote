import "server-only";

import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type LaborAssignmentRow = {
  id: string;
  maintenanceRecordId: string;
  laborRoleId: string | null;
  laborRoleName: string | null;
  memberUserId: string | null;
  memberDisplayName: string | null;
  workerName: string | null;
  shareBps: number;
  sortOrder: number;
};

type AssignmentDb = {
  id: string;
  maintenance_record_id: string;
  labor_role_id: string | null;
  member_user_id: string | null;
  worker_name: string | null;
  share_bps: number;
  sort_order: number;
  labor_roles: { name: string } | { name: string }[] | null;
  member: { display_name: string | null } | { display_name: string | null }[] | null;
};

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapAssignment(row: AssignmentDb): LaborAssignmentRow {
  const role = asSingle(row.labor_roles);
  const profile = asSingle(row.member);
  return {
    id: row.id,
    maintenanceRecordId: row.maintenance_record_id,
    laborRoleId: row.labor_role_id,
    laborRoleName: role?.name ?? null,
    memberUserId: row.member_user_id,
    memberDisplayName: profile?.display_name ?? null,
    workerName: row.worker_name,
    shareBps: row.share_bps,
    sortOrder: row.sort_order,
  };
}

const ASSIGNMENT_SELECT =
  "id, maintenance_record_id, labor_role_id, member_user_id, worker_name, share_bps, sort_order, labor_roles(name), member:profiles!member_user_id(display_name)";

export async function listRecordLaborAssignments(
  recordId: string,
): Promise<LaborAssignmentRow[]> {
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
    .from("labor_assignments")
    .select(ASSIGNMENT_SELECT)
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return (data as AssignmentDb[]).map(mapAssignment);
}

export function assignmentDisplayName(row: LaborAssignmentRow): string {
  if (row.memberDisplayName?.trim()) {
    return row.memberDisplayName.trim();
  }
  if (row.workerName?.trim()) {
    return row.workerName.trim();
  }
  return "—";
}
