import "server-only";

import { unstable_cache } from "next/cache";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import {
  pickUpcomingSource,
  resolveUpcomingService,
} from "@/lib/calculations/upcoming";
import { recordCostSummary } from "@/lib/calculations/summary";
import { getSupabasePublicEnv } from "@/lib/env";
import { centsToDollarString } from "@/lib/money";
import { createAuthedClient } from "@/lib/supabase/authed";

export type DashboardRecentJob = {
  id: string;
  title: string;
  date: string;
  vehicleId: string;
  vehicleLabel: string;
  customerName: string;
  totalCents: number;
  totalDisplay: string;
};

export type DashboardOverview = {
  activeCustomers: number;
  activeVehicles: number;
  completedThisMonth: number;
  upcomingDue: number;
  recentCompleted: DashboardRecentJob[];
};

const RECENT_LIMIT = 8;
const DASHBOARD_REVALIDATE_SECONDS = 60;

const empty: DashboardOverview = {
  activeCustomers: 0,
  activeVehicles: 0,
  completedThisMonth: 0,
  upcomingDue: 0,
  recentCompleted: [],
};

function monthBoundsIso(todayIso: string): { start: string; end: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(todayIso);
  if (!match) {
    throw new Error(`Invalid ISO date: ${todayIso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

function vehicleLabelFrom(row: {
  make: string;
  model: string;
  year: number;
  nickname: string | null;
}): string {
  const base = `${row.year} ${row.make} ${row.model}`;
  return row.nickname ? `${row.nickname} · ${base}` : base;
}

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

async function loadDashboardOverview(
  userId: string,
  accessToken: string,
  todayIso: string,
): Promise<DashboardOverview> {
  const supabase = createAuthedClient(accessToken);
  const { start: monthStart, end: monthEnd } = monthBoundsIso(todayIso);

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("parts_markup_bps")
    .eq("id", userId)
    .maybeSingle();
  const markupBps = profileRow?.parts_markup_bps ?? 0;

  const [
    { count: customerCount },
    { data: activeVehicles },
    { count: monthCount },
    { data: completedForUpcoming },
    { data: recentRows },
  ] = await Promise.all([
    supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("vehicles")
      .select("id, current_km")
      .eq("user_id", userId)
      .eq("status", "active"),
    supabase
      .from("maintenance_records")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "completed")
      .gte("date", monthStart)
      .lte("date", monthEnd),
    supabase
      .from("maintenance_records")
      .select(
        "vehicle_id, status, date, next_service_date, next_service_km, created_at",
      )
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("maintenance_records")
      .select(
        "id, title, date, vehicle_id, vehicles(make, model, year, nickname, customers(name))",
      )
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(RECENT_LIMIT),
  ]);

  const vehicles = (activeVehicles ?? []) as {
    id: string;
    current_km: number;
  }[];
  const vehicleIds = new Set(vehicles.map((v) => v.id));

  type UpcomingRow = {
    vehicle_id: string;
    status: string;
    date: string;
    next_service_date: string | null;
    next_service_km: number | null;
    created_at: string;
  };

  const byVehicle = new Map<
    string,
    {
      status: string;
      nextServiceDate: string | null;
      nextServiceKm: number | null;
    }[]
  >();

  for (const row of (completedForUpcoming ?? []) as UpcomingRow[]) {
    if (!vehicleIds.has(row.vehicle_id)) {
      continue;
    }
    const list = byVehicle.get(row.vehicle_id) ?? [];
    list.push({
      status: row.status,
      nextServiceDate: row.next_service_date,
      nextServiceKm: row.next_service_km,
    });
    byVehicle.set(row.vehicle_id, list);
  }

  let upcomingDue = 0;
  for (const vehicle of vehicles) {
    const source = pickUpcomingSource(byVehicle.get(vehicle.id) ?? []);
    const result = resolveUpcomingService({
      todayIso,
      currentKm: vehicle.current_km,
      source,
    });
    if (result.isDue) {
      upcomingDue += 1;
    }
  }

  type RecentDb = {
    id: string;
    title: string;
    date: string;
    vehicle_id: string;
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

  const recent = (recentRows ?? []) as RecentDb[];
  const recentIds = recent.map((r) => r.id);

  const totalsById = new Map<string, number>();
  if (recentIds.length > 0) {
    const [{ data: parts }, { data: labor }] = await Promise.all([
      supabase
        .from("parts")
        .select("quantity, unit_cost_cents, maintenance_record_id")
        .eq("user_id", userId)
        .in("maintenance_record_id", recentIds),
      supabase
        .from("labor_entries")
        .select("duration_minutes, hourly_rate_cents, maintenance_record_id")
        .eq("user_id", userId)
        .in("maintenance_record_id", recentIds),
    ]);

    const partsByRecord = new Map<
      string,
      { quantity: string; unitCostCents: number }[]
    >();
    for (const row of parts ?? []) {
      const id = row.maintenance_record_id as string;
      const list = partsByRecord.get(id) ?? [];
      list.push({
        quantity: String(row.quantity),
        unitCostCents: row.unit_cost_cents as number,
      });
      partsByRecord.set(id, list);
    }

    const laborByRecord = new Map<
      string,
      { durationMinutes: number; hourlyRateCents: number }[]
    >();
    for (const row of labor ?? []) {
      const id = row.maintenance_record_id as string;
      const list = laborByRecord.get(id) ?? [];
      list.push({
        durationMinutes: row.duration_minutes as number,
        hourlyRateCents: row.hourly_rate_cents as number,
      });
      laborByRecord.set(id, list);
    }

    for (const id of recentIds) {
      totalsById.set(
        id,
        recordCostSummary(
          partsByRecord.get(id) ?? [],
          laborByRecord.get(id) ?? [],
          markupBps,
        ).total,
      );
    }
  }

  const recentCompleted: DashboardRecentJob[] = recent.map((row) => {
    const vehicle = Array.isArray(row.vehicles) ? row.vehicles[0] : row.vehicles;
    const customer = vehicle
      ? Array.isArray(vehicle.customers)
        ? vehicle.customers[0]
        : vehicle.customers
      : null;
    const totalCents = totalsById.get(row.id) ?? 0;
    return {
      id: row.id,
      title: row.title,
      date: row.date,
      vehicleId: row.vehicle_id,
      vehicleLabel: vehicle ? vehicleLabelFrom(vehicle) : "—",
      customerName: customer?.name ?? "—",
      totalCents,
      totalDisplay: formatUsd(totalCents),
    };
  });

  return {
    activeCustomers: customerCount ?? 0,
    activeVehicles: vehicles.length,
    completedThisMonth: monthCount ?? 0,
    upcomingDue,
    recentCompleted,
  };
}

/**
 * Read-model aggregates for Inicio. Upcoming uses the same helpers as vehicle detail.
 * Cached per user + calendar day; invalidated via `cacheTags.dashboard`.
 */
export async function getDashboardOverview(
  todayIso = new Date().toISOString().slice(0, 10),
): Promise<DashboardOverview> {
  if (!getSupabasePublicEnv()) {
    return empty;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return empty;
  }

  const { user, accessToken } = ctx;

  return unstable_cache(
    async () => loadDashboardOverview(user.id, accessToken, todayIso),
    ["dashboard-overview", user.id, todayIso],
    {
      tags: [cacheTags.dashboard(user.id)],
      revalidate: DASHBOARD_REVALIDATE_SECONDS,
    },
  )();
}
