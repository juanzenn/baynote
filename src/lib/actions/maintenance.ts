"use server";

import { revalidatePath } from "next/cache";

import { jobsMonthKey, updateWorkshopData, type WorkshopDataKey } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { decideVehicleKmUpdate } from "@/lib/km";
import { routes } from "@/lib/routes";
import { WORKSHOP_MEDIA_BUCKET } from "@/lib/supabase/storage";
import { createClient } from "@/lib/supabase/server";
import {
  maintenanceFormSchema,
  maintenanceToColumns,
  recordStatusValues,
} from "@/lib/validations/maintenance";
import { requireWorkshop } from "@/lib/workshop";

async function loadActiveVehicle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workshopId: string,
  vehicleId: string,
) {
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, current_km, status, customer_id")
    .eq("id", vehicleId)
    .eq("workshop_id", workshopId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as {
    id: string;
    current_km: number;
    status: "active" | "archived";
    customer_id: string;
  };
}

async function maybeBumpVehicleKm(opts: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  workshopId: string;
  vehicleId: string;
  vehicleKm: number;
  recordKm: number;
  status: string;
}): Promise<{ warning?: string; bumped?: boolean }> {
  const decision = decideVehicleKmUpdate({
    status: opts.status,
    recordKm: opts.recordKm,
    vehicleCurrentKm: opts.vehicleKm,
  });

  if (decision === "warn") {
    return { warning: copy.maintenance.kmWarningLower };
  }

  if (decision !== "bump") {
    return {};
  }

  await opts.supabase
    .from("vehicles")
    .update({
      current_km: opts.recordKm,
      updated_at: new Date().toISOString(),
    })
    .eq("id", opts.vehicleId)
    .eq("workshop_id", opts.workshopId);

  return { bumped: true };
}

function revalidateWorkPaths(
  workshopId: string,
  recordId: string,
  vehicleId: string,
  customerId?: string,
  opts?: { vehicleKmChanged?: boolean },
) {
  revalidatePath(routes.addWork);
  revalidatePath(routes.work(recordId));
  revalidatePath(routes.workEdit(recordId));
  revalidatePath(routes.vehicle(vehicleId));
  revalidatePath(routes.vehicles);
  if (customerId) {
    revalidatePath(routes.customer(customerId));
  }
  const tags: WorkshopDataKey[] = [
    jobsMonthKey(),
    "upcoming",
    "recent-jobs",
  ];
  if (opts?.vehicleKmChanged) {
    tags.push("vehicles");
  }
  updateWorkshopData(workshopId, ...tags);
}

export async function createMaintenanceRecord(input: unknown) {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = maintenanceFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.maintenance.errors.save,
    };
  }

  const vehicle = await loadActiveVehicle(
    auth.supabase,
    auth.workshopId,
    parsed.data.vehicleId,
  );

  if (!vehicle) {
    return { error: copy.vehicles.errors.notFound };
  }

  const columns = maintenanceToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("maintenance_records")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      ...columns,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.maintenance.errors.save };
  }

  const kmResult = await maybeBumpVehicleKm({
    supabase: auth.supabase,
    workshopId: auth.workshopId,
    vehicleId: vehicle.id,
    vehicleKm: vehicle.current_km,
    recordKm: parsed.data.km,
    status: parsed.data.status,
  });

  revalidateWorkPaths(
    auth.workshopId,
    data.id,
    vehicle.id,
    vehicle.customer_id,
    { vehicleKmChanged: Boolean(kmResult.bumped) },
  );

  return {
    id: data.id as string,
    warning: kmResult.warning,
  };
}

export async function updateMaintenanceRecord(id: string, input: unknown) {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = maintenanceFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.maintenance.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("maintenance_records")
    .select("id, vehicle_id")
    .eq("id", id)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.maintenance.errors.notFound };
  }

  if (existing.vehicle_id !== parsed.data.vehicleId) {
    return { error: copy.maintenance.errors.save };
  }

  const vehicle = await loadActiveVehicle(
    auth.supabase,
    auth.workshopId,
    parsed.data.vehicleId,
  );

  if (!vehicle) {
    return { error: copy.vehicles.errors.notFound };
  }

  const columns = maintenanceToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("maintenance_records")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.maintenance.errors.save };
  }

  const { syncRecordLiquidatableUnits } = await import(
    "@/lib/liquidatable-sync"
  );
  await syncRecordLiquidatableUnits(auth.supabase, {
    workshopId: auth.workshopId,
    userId: auth.user.id,
    recordId: id,
  });

  const kmResult = await maybeBumpVehicleKm({
    supabase: auth.supabase,
    workshopId: auth.workshopId,
    vehicleId: vehicle.id,
    vehicleKm: vehicle.current_km,
    recordKm: parsed.data.km,
    status: parsed.data.status,
  });

  revalidateWorkPaths(
    auth.workshopId,
    id,
    vehicle.id,
    vehicle.customer_id,
    { vehicleKmChanged: Boolean(kmResult.bumped) },
  );

  return { id, warning: kmResult.warning };
}

export async function updateMaintenanceRecordStatus(
  id: string,
  status: unknown,
) {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsedStatus = recordStatusValues.includes(
    status as (typeof recordStatusValues)[number],
  )
    ? (status as (typeof recordStatusValues)[number])
    : null;

  if (!parsedStatus) {
    return { error: copy.maintenance.errors.status };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("maintenance_records")
    .select("id, vehicle_id, km, status")
    .eq("id", id)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.maintenance.errors.notFound };
  }

  if (existing.status === parsedStatus) {
    return { id, success: copy.maintenance.statusChanged };
  }

  const vehicle = await loadActiveVehicle(
    auth.supabase,
    auth.workshopId,
    existing.vehicle_id,
  );

  if (!vehicle) {
    return { error: copy.vehicles.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("maintenance_records")
    .update({
      status: parsedStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.maintenance.errors.status };
  }

  const { syncRecordLiquidatableUnits } = await import(
    "@/lib/liquidatable-sync"
  );
  await syncRecordLiquidatableUnits(auth.supabase, {
    workshopId: auth.workshopId,
    userId: auth.user.id,
    recordId: id,
  });

  const kmResult = await maybeBumpVehicleKm({
    supabase: auth.supabase,
    workshopId: auth.workshopId,
    vehicleId: vehicle.id,
    vehicleKm: vehicle.current_km,
    recordKm: existing.km as number,
    status: parsedStatus,
  });

  revalidateWorkPaths(
    auth.workshopId,
    id,
    vehicle.id,
    vehicle.customer_id,
    { vehicleKmChanged: Boolean(kmResult.bumped) },
  );

  return {
    id,
    success: copy.maintenance.statusChanged,
    warning: kmResult.warning,
  };
}

export async function discardDraftMaintenanceRecord(id: string) {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("maintenance_records")
    .select("id, vehicle_id, status, vehicles(customer_id)")
    .eq("id", id)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.maintenance.errors.notFound };
  }

  if (existing.status !== "draft") {
    return { error: copy.maintenance.errors.discard };
  }

  const { data: photoRows } = await auth.supabase
    .from("photos")
    .select("storage_path")
    .eq("workshop_id", auth.workshopId)
    .eq("maintenance_record_id", id);

  const paths = (photoRows ?? [])
    .map((row) => row.storage_path as string)
    .filter(Boolean);

  if (paths.length > 0) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove(paths);
  }

  const { error } = await auth.supabase
    .from("maintenance_records")
    .delete()
    .eq("id", id)
    .eq("workshop_id", auth.workshopId)
    .eq("status", "draft");

  if (error) {
    return { error: copy.maintenance.errors.discardFailed };
  }

  const vehicleJoin = existing.vehicles as
    | { customer_id: string }
    | { customer_id: string }[]
    | null;
  const customerId = Array.isArray(vehicleJoin)
    ? vehicleJoin[0]?.customer_id
    : vehicleJoin?.customer_id;

  revalidateWorkPaths(
    auth.workshopId,
    id,
    existing.vehicle_id,
    customerId,
  );
  return {
    success: copy.maintenance.discarded,
    vehicleId: existing.vehicle_id as string,
  };
}
