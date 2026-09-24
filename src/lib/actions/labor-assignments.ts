"use server";

import { revalidatePath } from "next/cache";

import { updateWorkshopData } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  laborAssignmentFormSchema,
  laborAssignmentToColumns,
} from "@/lib/validations/labor-assignments";
import { requireWorkshop, requireWorkshopOwner } from "@/lib/workshop";

async function loadOwnedRecord(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workshopId: string,
  recordId: string,
) {
  const { data, error } = await supabase
    .from("maintenance_records")
    .select("id, vehicle_id, vehicles(customer_id)")
    .eq("id", recordId)
    .eq("workshop_id", workshopId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const vehicleJoin = data.vehicles as
    | { customer_id: string }
    | { customer_id: string }[]
    | null;
  const customerId = Array.isArray(vehicleJoin)
    ? vehicleJoin[0]?.customer_id
    : vehicleJoin?.customer_id;

  return {
    id: data.id as string,
    vehicle_id: data.vehicle_id as string,
    customer_id: customerId as string | undefined,
  };
}

async function loadOwnedLaborEntry(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workshopId: string,
  laborEntryId: string,
) {
  const { data, error } = await supabase
    .from("labor_entries")
    .select("id, maintenance_record_id")
    .eq("id", laborEntryId)
    .eq("workshop_id", workshopId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id as string,
    maintenance_record_id: data.maintenance_record_id as string,
  };
}

function revalidateAssignmentPaths(
  workshopId: string,
  recordId: string,
  vehicleId: string,
  customerId?: string,
) {
  revalidatePath(routes.work(recordId));
  revalidatePath(routes.workEdit(recordId));
  revalidatePath(routes.vehicle(vehicleId));
  if (customerId) {
    revalidatePath(routes.customer(customerId));
  }
  updateWorkshopData(workshopId, "recent-jobs");
}

export type AssignmentMemberOption = {
  userId: string;
  displayName: string | null;
};

/** Roster for job labor assignment (any workshop member). */
export async function listAssignmentMembers(): Promise<
  { members: AssignmentMemberOption[] } | { error: string }
> {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("workshop_members")
    .select("user_id, profiles(display_name)")
    .eq("workshop_id", auth.workshopId)
    .order("created_at", { ascending: true });

  if (error) {
    return { error: copy.laborAssignments.errors.loadMembers };
  }

  const members: AssignmentMemberOption[] = (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const typed = profile as { display_name: string | null } | null | undefined;
    return {
      userId: row.user_id as string,
      displayName: typed?.display_name ?? null,
    };
  });

  return { members };
}

export async function createLaborAssignment(
  laborEntryId: string,
  input: unknown,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborAssignmentFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.laborAssignments.errors.save,
    };
  }

  const entry = await loadOwnedLaborEntry(
    auth.supabase,
    auth.workshopId,
    laborEntryId,
  );
  if (!entry) {
    return { error: copy.labor.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    entry.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const columns = laborAssignmentToColumns(parsed.data);

  if (columns.laborRoleId) {
    const { data: role } = await auth.supabase
      .from("labor_roles")
      .select("id")
      .eq("id", columns.laborRoleId)
      .eq("workshop_id", auth.workshopId)
      .eq("status", "active")
      .maybeSingle();
    if (!role) {
      return { error: copy.laborAssignments.errors.roleNotFound };
    }
  }

  if (columns.memberUserId) {
    const { data: member } = await auth.supabase
      .from("workshop_members")
      .select("user_id")
      .eq("workshop_id", auth.workshopId)
      .eq("user_id", columns.memberUserId)
      .maybeSingle();
    if (!member) {
      return { error: copy.laborAssignments.errors.memberNotFound };
    }
  }

  const { data: maxRow } = await auth.supabase
    .from("labor_assignments")
    .select("sort_order")
    .eq("workshop_id", auth.workshopId)
    .eq("labor_entry_id", laborEntryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sortOrder =
    typeof maxRow?.sort_order === "number" ? maxRow.sort_order + 1 : 0;

  const { data, error } = await auth.supabase
    .from("labor_assignments")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      maintenance_record_id: entry.maintenance_record_id,
      labor_entry_id: laborEntryId,
      labor_role_id: columns.laborRoleId,
      member_user_id: columns.memberUserId,
      worker_name: columns.workerName,
      share_bps: columns.shareBps,
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.laborAssignments.errors.save };
  }

  revalidateAssignmentPaths(
    auth.workshopId,
    record.id,
    record.vehicle_id,
    record.customer_id,
  );
  return { id: data.id as string, success: copy.laborAssignments.saved };
}

export async function updateLaborAssignment(
  assignmentId: string,
  input: unknown,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborAssignmentFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.laborAssignments.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_assignments")
    .select("id, maintenance_record_id")
    .eq("id", assignmentId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.laborAssignments.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const columns = laborAssignmentToColumns(parsed.data);

  if (columns.laborRoleId) {
    const { data: role } = await auth.supabase
      .from("labor_roles")
      .select("id")
      .eq("id", columns.laborRoleId)
      .eq("workshop_id", auth.workshopId)
      .maybeSingle();
    if (!role) {
      return { error: copy.laborAssignments.errors.roleNotFound };
    }
  }

  if (columns.memberUserId) {
    const { data: member } = await auth.supabase
      .from("workshop_members")
      .select("user_id")
      .eq("workshop_id", auth.workshopId)
      .eq("user_id", columns.memberUserId)
      .maybeSingle();
    if (!member) {
      return { error: copy.laborAssignments.errors.memberNotFound };
    }
  }

  const { error } = await auth.supabase
    .from("labor_assignments")
    .update({
      labor_role_id: columns.laborRoleId,
      member_user_id: columns.memberUserId,
      worker_name: columns.workerName,
      share_bps: columns.shareBps,
      updated_at: new Date().toISOString(),
    })
    .eq("id", assignmentId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.laborAssignments.errors.save };
  }

  revalidateAssignmentPaths(
    auth.workshopId,
    record.id,
    record.vehicle_id,
    record.customer_id,
  );
  return { id: assignmentId, success: copy.laborAssignments.saved };
}

export async function deleteLaborAssignment(assignmentId: string) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_assignments")
    .select("id, maintenance_record_id")
    .eq("id", assignmentId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.laborAssignments.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("labor_assignments")
    .delete()
    .eq("id", assignmentId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.laborAssignments.errors.remove };
  }

  revalidateAssignmentPaths(
    auth.workshopId,
    record.id,
    record.vehicle_id,
    record.customer_id,
  );
  return { success: copy.laborAssignments.removed };
}
