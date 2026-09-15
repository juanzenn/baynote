import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { recordStatusValues } from "@/lib/validations/maintenance";
import { lookupWorkshopId } from "@/lib/workshop";

export type MaintenanceRecordRow = {
  id: string;
  vehicleId: string;
  title: string;
  description: string;
  date: string;
  km: number;
  status: (typeof recordStatusValues)[number];
  ownerNotes: string | null;
  internalNotes: string | null;
  nextServiceDate: string | null;
  nextServiceKm: number | null;
  shareToken: string;
  createdAt: string;
  updatedAt: string;
  vehicleLabel?: string | null;
  customerName?: string | null;
};

type DbRow = {
  id: string;
  vehicle_id: string;
  title: string;
  description: string;
  date: string;
  km: number;
  status: MaintenanceRecordRow["status"];
  owner_notes: string | null;
  internal_notes: string | null;
  next_service_date: string | null;
  next_service_km: number | null;
  share_token: string;
  created_at: string;
  updated_at: string;
  vehicles?:
    | {
        make: string;
        model: string;
        year: number;
        nickname: string | null;
        customers?: { name: string } | { name: string }[] | null;
      }
    | {
        make: string;
        model: string;
        year: number;
        nickname: string | null;
        customers?: { name: string } | { name: string }[] | null;
      }[]
    | null;
};

function mapRecord(row: DbRow): MaintenanceRecordRow {
  const vehicle = Array.isArray(row.vehicles) ? row.vehicles[0] : row.vehicles;
  const customer = vehicle
    ? Array.isArray(vehicle.customers)
      ? vehicle.customers[0]
      : vehicle.customers
    : null;

  const vehicleLabel = vehicle
    ? vehicle.nickname
      ? `${vehicle.nickname} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`
      : `${vehicle.year} ${vehicle.make} ${vehicle.model}`
    : null;

  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    title: row.title,
    description: row.description,
    date: row.date,
    km: row.km,
    status: row.status,
    ownerNotes: row.owner_notes,
    internalNotes: row.internal_notes,
    nextServiceDate: row.next_service_date,
    nextServiceKm: row.next_service_km,
    shareToken: row.share_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vehicleLabel,
    customerName: customer?.name ?? null,
  };
}

const recordSelect =
  "id, vehicle_id, title, description, date, km, status, owner_notes, internal_notes, next_service_date, next_service_km, share_token, created_at, updated_at";

export async function getMaintenanceRecord(id: string) {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return null;
  }

  const { data, error } = await supabase
    .from("maintenance_records")
    .select(
      `${recordSelect}, vehicles(make, model, year, nickname, customers(name))`,
    )
    .eq("workshop_id", workshopId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.maintenance.errors.load);
  }

  return data ? mapRecord(data as DbRow) : null;
}

export async function listVehicleMaintenanceRecords(vehicleId: string) {
  if (!getSupabasePublicEnv()) {
    return [] as MaintenanceRecordRow[];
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
    .from("maintenance_records")
    .select(recordSelect)
    .eq("workshop_id", workshopId)
    .eq("vehicle_id", vehicleId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.maintenance.errors.load);
  }

  return (data as DbRow[]).map(mapRecord);
}

/** Workshop-wide jobs list for the signed-in mechanic (RLS + workshop_id). */
export async function listMaintenanceRecords() {
  if (!getSupabasePublicEnv()) {
    return [] as MaintenanceRecordRow[];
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
    .from("maintenance_records")
    .select(
      `${recordSelect}, vehicles(make, model, year, nickname, customers(name))`,
    )
    .eq("workshop_id", workshopId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.maintenance.errors.load);
  }

  return (data as DbRow[]).map(mapRecord);
}
