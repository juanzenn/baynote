import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type VehicleRecord = {
  id: string;
  customerId: string;
  make: string;
  model: string;
  year: number;
  currentKm: number;
  registration: string | null;
  vin: string | null;
  color: string | null;
  fuelType: "gasoline" | "diesel" | "hybrid" | "electric" | "other" | null;
  transmission: "manual" | "automatic" | "other" | null;
  nickname: string | null;
  notes: string | null;
  coverImagePath: string | null;
  status: "active" | "archived";
  archivedViaCustomer: boolean;
  createdAt: string;
  updatedAt: string;
  customerName?: string | null;
};

type VehicleRow = {
  id: string;
  customer_id: string;
  make: string;
  model: string;
  year: number;
  current_km: number;
  registration: string | null;
  vin: string | null;
  color: string | null;
  fuel_type: VehicleRecord["fuelType"];
  transmission: VehicleRecord["transmission"];
  nickname: string | null;
  notes: string | null;
  cover_image_path: string | null;
  status: "active" | "archived";
  archived_via_customer: boolean;
  created_at: string;
  updated_at: string;
  customers?: { name: string } | { name: string }[] | null;
};

function mapVehicle(row: VehicleRow): VehicleRecord {
  const customer = Array.isArray(row.customers)
    ? row.customers[0]
    : row.customers;

  return {
    id: row.id,
    customerId: row.customer_id,
    make: row.make,
    model: row.model,
    year: row.year,
    currentKm: row.current_km,
    registration: row.registration,
    vin: row.vin,
    color: row.color,
    fuelType: row.fuel_type,
    transmission: row.transmission,
    nickname: row.nickname,
    notes: row.notes,
    coverImagePath: row.cover_image_path,
    status: row.status,
    archivedViaCustomer: row.archived_via_customer,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    customerName: customer?.name ?? null,
  };
}

const vehicleSelect =
  "id, customer_id, make, model, year, current_km, registration, vin, color, fuel_type, transmission, nickname, notes, cover_image_path, status, archived_via_customer, created_at, updated_at";
export function vehicleLabel(vehicle: Pick<VehicleRecord, "year" | "make" | "model" | "nickname">) {
  const base = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
  return vehicle.nickname ? `${vehicle.nickname} · ${base}` : base;
}

export async function listVehicles(status: "active" | "archived" = "active") {
  if (!getSupabasePublicEnv()) {
    return [] as VehicleRecord[];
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
    .from("vehicles")
    .select(`${vehicleSelect}, customers(name)`)
    .eq("workshop_id", workshopId)
    .eq("status", status)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.vehicles.errors.load);
  }

  return (data as VehicleRow[]).map(mapVehicle);
}

export async function listCustomerVehicles(
  customerId: string,
  status: "active" | "archived" | "all" = "active",
) {
  if (!getSupabasePublicEnv()) {
    return [] as VehicleRecord[];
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
    .from("vehicles")
    .select(vehicleSelect)
    .eq("workshop_id", workshopId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message || copy.vehicles.errors.load);
  }

  return (data as VehicleRow[]).map(mapVehicle);
}

export async function getVehicle(id: string) {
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
    .from("vehicles")
    .select(`${vehicleSelect}, customers(name)`)
    .eq("workshop_id", workshopId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.vehicles.errors.load);
  }

  return data ? mapVehicle(data as VehicleRow) : null;
}
