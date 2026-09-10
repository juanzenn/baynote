"use server";

import { revalidatePath } from "next/cache";

import { invalidateWorkshopCache } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { laborFormSchema, laborToColumns } from "@/lib/validations/labor";

async function requireUser() {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig as string };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.unauthenticated as string };
  }

  return { supabase, user };
}

async function loadOwnedRecord(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  recordId: string,
) {
  const { data, error } = await supabase
    .from("maintenance_records")
    .select("id, vehicle_id, vehicles(customer_id)")
    .eq("id", recordId)
    .eq("user_id", userId)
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
  userId: string,
  recordId: string,
  vehicleId: string,
  customerId?: string,
) {
  invalidateWorkshopCache(
    userId,
    "records",
    "vehicles",
    "customers",
    "dashboard",
  );
  revalidatePath(routes.home);
  revalidatePath(routes.work(recordId));
  revalidatePath(routes.workEdit(recordId));
  revalidatePath(routes.vehicle(vehicleId));
  if (customerId) {
    revalidatePath(routes.customer(customerId));
  }
}

export async function createLaborEntry(recordId: string, input: unknown) {
  const auth = await requireUser();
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
    auth.user.id,
    recordId,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const { data: maxRow } = await auth.supabase
    .from("labor_entries")
    .select("sort_order")
    .eq("user_id", auth.user.id)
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
      user_id: auth.user.id,
      maintenance_record_id: recordId,
      sort_order: sortOrder,
      ...columns,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.labor.errors.save };
  }

  revalidateLaborPaths(auth.user.id, recordId, record.vehicle_id, record.customer_id);
  return { id: data.id as string, success: copy.labor.saved };
}

export async function updateLaborEntry(laborId: string, input: unknown) {
  const auth = await requireUser();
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
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.labor.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.user.id,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const columns = laborToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("labor_entries")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", laborId)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.labor.errors.save };
  }

  revalidateLaborPaths(auth.user.id, record.id, record.vehicle_id, record.customer_id);
  return { id: laborId, success: copy.labor.saved };
}

export async function deleteLaborEntry(laborId: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_entries")
    .select("id, maintenance_record_id")
    .eq("id", laborId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.labor.errors.notFound };
  }

  const record = await loadOwnedRecord(
    auth.supabase,
    auth.user.id,
    existing.maintenance_record_id,
  );
  if (!record) {
    return { error: copy.maintenance.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("labor_entries")
    .delete()
    .eq("id", laborId)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.labor.errors.remove };
  }

  revalidateLaborPaths(auth.user.id, record.id, record.vehicle_id, record.customer_id);
  return { success: copy.labor.removed };
}
