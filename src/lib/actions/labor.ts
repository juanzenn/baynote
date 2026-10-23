"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { laborFormSchema, laborToColumns } from "@/lib/validations/labor";
import { requireWorkshopManager } from "@/lib/workshop";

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

function revalidateLaborPaths(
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
}

export async function createLaborEntry(recordId: string, input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.labor.errors.save,
    };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    recordId,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const { data: maxRow } = await auth.supabase
    .from("labor_entries")
    .select("sort_order")
    .eq("workshop_id", auth.workshopId)
    .eq("maintenance_record_id", recordId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sortOrder =
    typeof maxRow?.sort_order === "number" ? maxRow.sort_order + 1 : 0;

  const columns = laborToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("labor_entries")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      maintenance_record_id: recordId,
      sort_order: sortOrder,
      ...columns,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.labor.errors.save };
  }

  const { syncRecordLiquidatableUnits } = await import(
    "@/lib/liquidatable-sync"
  );
  await syncRecordLiquidatableUnits(auth.supabase, {
    workshopId: auth.workshopId,
    userId: auth.user.id,
    recordId,
  });

  revalidateLaborPaths(recordId, record.vehicle_id, record.customer_id);
  return { id: data.id as string, success: copy.labor.saved };
}

export async function updateLaborEntry(laborId: string, input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.labor.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_entries")
    .select("id, maintenance_record_id")
    .eq("id", laborId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.labor.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const {
    assertJobLineMutable,
  } = await import("@/lib/job-line-locks");
  const lockError = await assertJobLineMutable(auth.supabase, {
    workshopId: auth.workshopId,
    laborEntryId: laborId,
  });
  if (lockError) {
    return { error: lockError };
  }

  const columns = laborToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("labor_entries")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", laborId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.labor.errors.save };
  }

  const { syncRecordLiquidatableUnits } = await import(
    "@/lib/liquidatable-sync"
  );
  await syncRecordLiquidatableUnits(auth.supabase, {
    workshopId: auth.workshopId,
    userId: auth.user.id,
    recordId: record.id,
  });

  revalidateLaborPaths(record.id, record.vehicle_id, record.customer_id);
  return { id: laborId, success: copy.labor.saved };
}

export async function deleteLaborEntry(laborId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_entries")
    .select("id, maintenance_record_id")
    .eq("id", laborId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.labor.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.workshopId,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const {
    assertJobLineMutable,
    deleteMutableUnitsForLine,
  } = await import("@/lib/job-line-locks");
  const lockError = await assertJobLineMutable(auth.supabase, {
    workshopId: auth.workshopId,
    laborEntryId: laborId,
  });
  if (lockError) {
    return { error: lockError };
  }

  try {
    await deleteMutableUnitsForLine(auth.supabase, {
      workshopId: auth.workshopId,
      laborEntryId: laborId,
    });
  } catch {
    return { error: copy.labor.errors.remove };
  }

  const { error } = await auth.supabase
    .from("labor_entries")
    .delete()
    .eq("id", laborId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.labor.errors.remove };
  }

  const { syncRecordLiquidatableUnits } = await import(
    "@/lib/liquidatable-sync"
  );
  await syncRecordLiquidatableUnits(auth.supabase, {
    workshopId: auth.workshopId,
    userId: auth.user.id,
    recordId: record.id,
  });

  revalidateLaborPaths(record.id, record.vehicle_id, record.customer_id);
  return { success: copy.labor.removed };
}
