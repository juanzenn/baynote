import "server-only";

import { unstable_cache } from "next/cache";

import {
  pickUpcomingSource,
  resolveUpcomingService,
} from "@/lib/calculations/upcoming";
import { recordCostSummary } from "@/lib/calculations/summary";
import { jobsMonthKey, workshopTag } from "@/lib/cache-tags";
import { timeDashboardQuery } from "@/lib/dashboard-timing";
import { centsToDollarString } from "@/lib/money";
import { createBearerClient } from "@/lib/supabase/bearer";
import { getWorkshopLoaderSession } from "@/lib/workshop";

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

export type DashboardCounts = {
  activeCustomers: number;
  activeVehicles: number;
  completedThisMonth: number;
};

export type DashboardStats = DashboardCounts & {
  upcomingDue: number;
};

export type DashboardOverview = DashboardStats & {
  recentCompleted: DashboardRecentJob[];
};

const RECENT_LIMIT = 8;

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

const emptyCounts: DashboardCounts = {
  activeCustomers: 0,
  activeVehicles: 0,
  completedThisMonth: 0,
};

const emptyStats: DashboardStats = {
  ...emptyCounts,
  upcomingDue: 0,
};

function cachedCustomerCount(workshopId: string, accessToken: string) {
  return unstable_cache(
    async () =>
      timeDashboardQuery("customer-count", async () => {
        const supabase = createBearerClient(accessToken);
        const { count } = await supabase
          .from("customers")
          .select("id", { count: "exact", head: true })
          .eq("workshop_id", workshopId)
          .eq("status", "active");
        return count ?? 0;
      }),
    ["dashboard", "customer-count", workshopId],
    { tags: [workshopTag(workshopId, "customers")] },
  )();
}

function cachedActiveVehicleCount(workshopId: string, accessToken: string) {
  return unstable_cache(
    async () =>
      timeDashboardQuery("vehicle-count", async () => {
        const supabase = createBearerClient(accessToken);
        const { count } = await supabase
          .from("vehicles")
          .select("id", { count: "exact", head: true })
          .eq("workshop_id", workshopId)
          .eq("status", "active");
        return count ?? 0;
      }),
    ["dashboard", "vehicle-count", workshopId],
    { tags: [workshopTag(workshopId, "vehicles")] },
  )();
}

function cachedJobsThisMonth(
  workshopId: string,
  accessToken: string,
  todayIso: string,
) {
  const monthKey = jobsMonthKey(todayIso);
  const { start, end } = monthBoundsIso(todayIso);
  return unstable_cache(
    async () =>
      timeDashboardQuery("jobs-month", async () => {
        const supabase = createBearerClient(accessToken);
        const { count } = await supabase
          .from("maintenance_records")
          .select("id", { count: "exact", head: true })
          .eq("workshop_id", workshopId)
          .eq("status", "completed")
          .gte("date", start)
          .lte("date", end);
        return count ?? 0;
      }),
    ["dashboard", "jobs-month", workshopId, monthKey],
    { tags: [workshopTag(workshopId, monthKey)] },
  )();
}

function cachedUpcomingDue(
  workshopId: string,
  accessToken: string,
  todayIso: string,
) {
  return unstable_cache(
    async () =>
      timeDashboardQuery("upcoming", async () => {
        const supabase = createBearerClient(accessToken);
        const [{ data: activeVehicles }, { data: completedForUpcoming }] =
          await Promise.all([
            supabase
              .from("vehicles")
              .select("id, current_km")
              .eq("workshop_id", workshopId)
              .eq("status", "active"),
            supabase
              .from("maintenance_records")
              .select(
                "vehicle_id, status, date, next_service_date, next_service_km, created_at",
              )
              .eq("workshop_id", workshopId)
              .eq("status", "completed")
              .order("date", { ascending: false })
              .order("created_at", { ascending: false }),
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
        return upcomingDue;
      }),
    ["dashboard", "upcoming", workshopId, todayIso],
    {
      tags: [
        workshopTag(workshopId, "upcoming"),
        workshopTag(workshopId, "vehicles"),
      ],
    },
  )();
}

function cachedRecentJobs(workshopId: string, accessToken: string) {
  return unstable_cache(
    async () =>
      timeDashboardQuery("recent-jobs", async () => {
        const supabase = createBearerClient(accessToken);
        const { data: recentRows } = await supabase
          .from("maintenance_records")
          .select(
            "id, title, date, vehicle_id, vehicles(make, model, year, nickname, customers(name))",
          )
          .eq("workshop_id", workshopId)
          .eq("status", "completed")
          .order("date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(RECENT_LIMIT);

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
              .select(
                "quantity, unit_cost_cents, markup_bps, delivery_cost_cents, maintenance_record_id",
              )
              .eq("workshop_id", workshopId)
              .in("maintenance_record_id", recentIds),
            supabase
              .from("labor_entries")
              .select(
                "duration_minutes, hourly_rate_cents, maintenance_record_id",
              )
              .eq("workshop_id", workshopId)
              .in("maintenance_record_id", recentIds),
          ]);

          const partsByRecord = new Map<
            string,
            {
              quantity: string;
              unitCostCents: number;
              markupBps: number;
              deliveryCostCents: number;
            }[]
          >();
          for (const row of parts ?? []) {
            const id = row.maintenance_record_id as string;
            const list = partsByRecord.get(id) ?? [];
            list.push({
              quantity: String(row.quantity),
              unitCostCents: row.unit_cost_cents as number,
              markupBps: row.markup_bps as number,
              deliveryCostCents: row.delivery_cost_cents as number,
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
              ).total,
            );
          }
        }

        return recent.map((row): DashboardRecentJob => {
          const vehicle = Array.isArray(row.vehicles)
            ? row.vehicles[0]
            : row.vehicles;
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
      }),
    ["dashboard", "recent-jobs", workshopId],
    { tags: [workshopTag(workshopId, "recent-jobs")] },
  )();
}

/** Cheap Inicio counts (customers / vehicles / jobs this month). */
export async function getDashboardCounts(
  todayIso = new Date().toISOString().slice(0, 10),
): Promise<DashboardCounts> {
  const session = await getWorkshopLoaderSession();
  if (!session) {
    return emptyCounts;
  }

  const { workshopId, accessToken } = session;
  const [activeCustomers, activeVehicles, completedThisMonth] =
    await Promise.all([
      cachedCustomerCount(workshopId, accessToken),
      cachedActiveVehicleCount(workshopId, accessToken),
      cachedJobsThisMonth(workshopId, accessToken, todayIso),
    ]);

  return {
    activeCustomers,
    activeVehicles,
    completedThisMonth,
  };
}

/** Heavy upcoming-due count (all completed next-service rows). */
export async function getDashboardUpcomingDue(
  todayIso = new Date().toISOString().slice(0, 10),
): Promise<number> {
  const session = await getWorkshopLoaderSession();
  if (!session) {
    return 0;
  }
  return cachedUpcomingDue(
    session.workshopId,
    session.accessToken,
    todayIso,
  );
}

/** Full stat strip (counts + upcoming). Prefer split loaders on Inicio. */
export async function getDashboardStats(
  todayIso = new Date().toISOString().slice(0, 10),
): Promise<DashboardStats> {
  const session = await getWorkshopLoaderSession();
  if (!session) {
    return emptyStats;
  }

  const { workshopId, accessToken } = session;
  const [activeCustomers, activeVehicles, completedThisMonth, upcomingDue] =
    await Promise.all([
      cachedCustomerCount(workshopId, accessToken),
      cachedActiveVehicleCount(workshopId, accessToken),
      cachedJobsThisMonth(workshopId, accessToken, todayIso),
      cachedUpcomingDue(workshopId, accessToken, todayIso),
    ]);

  return {
    activeCustomers,
    activeVehicles,
    completedThisMonth,
    upcomingDue,
  };
}

/** Recent completed jobs for Inicio (tagged Data Cache). */
export async function getDashboardRecent(): Promise<DashboardRecentJob[]> {
  const session = await getWorkshopLoaderSession();
  if (!session) {
    return [];
  }
  return cachedRecentJobs(session.workshopId, session.accessToken);
}
