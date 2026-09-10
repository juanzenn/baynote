import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";
import type { recordStatusValues } from "@/lib/validations/maintenance";
import { withWorkshopCache } from "@/lib/workshop-cache";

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
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vehicleLabel,
    customerName: customer?.name ?? null,
  };
}

const recordSelect =
  "id, vehicle_id, title, description, date, km, status, owner_notes, internal_notes, next_service_date, next_service_km, created_at, updated_at";

async function loadMaintenanceRecord(
  userId: string,
  accessToken: string,
  id: string,
): Promise<MaintenanceRecordRow | null> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase
    .from("maintenance_records")
    .select(
      `${recordSelect}, vehicles(make, model, year, nickname, customers(name))`,
    )
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.maintenance.errors.load);
  }

  return data ? mapRecord(data as DbRow) : null;
}

async function loadVehicleMaintenanceRecords(
  userId: string,
  accessToken: string,
  vehicleId: string,
): Promise<MaintenanceRecordRow[]> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase
    .from("maintenance_records")
    .select(recordSelect)
    .eq("user_id", userId)
    .eq("vehicle_id", vehicleId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.maintenance.errors.load);
  }

  return (data as DbRow[]).map(mapRecord);
}

export async function getMaintenanceRecord(id: string) {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return null;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["maintenance-record", user.id, id],
    [cacheTags.records(user.id)],
    () => loadMaintenanceRecord(user.id, accessToken, id),
  );
}

export async function listVehicleMaintenanceRecords(vehicleId: string) {
  if (!getSupabasePublicEnv()) {
    return [] as MaintenanceRecordRow[];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["vehicle-maintenance-records", user.id, vehicleId],
    [cacheTags.records(user.id), cacheTags.vehicles(user.id)],
    () => loadVehicleMaintenanceRecords(user.id, accessToken, vehicleId),
  );
}
