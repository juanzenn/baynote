export type UpcomingSource = {
  nextServiceDate: string | null;
  nextServiceKm: number | null;
};

export type UpcomingResult = {
  nextDate: string | null;
  nextKm: number | null;
  isDue: boolean;
  hasData: boolean;
};

const DATE_WINDOW_DAYS = 30;
const KM_WINDOW = 500;

/** Add calendar days to an ISO date (YYYY-MM-DD), returning YYYY-MM-DD. */
export function addDaysIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Vehicle upcoming service from the latest completed record that has
 * next-service date and/or km.
 *
 * Due if date ≤ today + 30 days OR current_km >= next_service_km - 500.
 */
export function resolveUpcomingService(opts: {
  todayIso: string;
  currentKm: number;
  source: UpcomingSource | null;
}): UpcomingResult {
  if (!opts.source) {
    return {
      nextDate: null,
      nextKm: null,
      isDue: false,
      hasData: false,
    };
  }

  const nextDate = opts.source.nextServiceDate;
  const nextKm = opts.source.nextServiceKm;
  const hasData = nextDate != null || nextKm != null;

  if (!hasData) {
    return {
      nextDate: null,
      nextKm: null,
      isDue: false,
      hasData: false,
    };
  }

  let dueByDate = false;
  if (nextDate) {
    const deadline = addDaysIso(opts.todayIso, DATE_WINDOW_DAYS);
    dueByDate = nextDate <= deadline;
  }

  let dueByKm = false;
  if (nextKm != null) {
    dueByKm = opts.currentKm >= nextKm - KM_WINDOW;
  }

  return {
    nextDate,
    nextKm,
    isDue: dueByDate || dueByKm,
    hasData: true,
  };
}

/**
 * Pick the latest completed record (already reverse-chronological) that
 * has next-service data.
 */
export function pickUpcomingSource<
  T extends { status: string; nextServiceDate: string | null; nextServiceKm: number | null },
>(records: T[]): UpcomingSource | null {
  for (const record of records) {
    if (record.status !== "completed") {
      continue;
    }
    if (record.nextServiceDate != null || record.nextServiceKm != null) {
      return {
        nextServiceDate: record.nextServiceDate,
        nextServiceKm: record.nextServiceKm,
      };
    }
  }
  return null;
}

/**
 * From reverse-chronological completed rows that already carry next-service
 * data, keep the latest source per vehicle.
 */
export function indexLatestUpcomingByVehicle<
  T extends {
    vehicleId: string;
    nextServiceDate: string | null;
    nextServiceKm: number | null;
  },
>(rows: T[]): Map<string, UpcomingSource> {
  const byVehicle = new Map<string, UpcomingSource>();
  for (const row of rows) {
    if (byVehicle.has(row.vehicleId)) {
      continue;
    }
    if (row.nextServiceDate == null && row.nextServiceKm == null) {
      continue;
    }
    byVehicle.set(row.vehicleId, {
      nextServiceDate: row.nextServiceDate,
      nextServiceKm: row.nextServiceKm,
    });
  }
  return byVehicle;
}

/** How many vehicles are due using the shared upcoming windows. */
export function countVehiclesUpcomingDue(opts: {
  todayIso: string;
  vehicles: { id: string; currentKm: number }[];
  sourceByVehicleId: Map<string, UpcomingSource>;
}): number {
  let upcomingDue = 0;
  for (const vehicle of opts.vehicles) {
    const result = resolveUpcomingService({
      todayIso: opts.todayIso,
      currentKm: vehicle.currentKm,
      source: opts.sourceByVehicleId.get(vehicle.id) ?? null,
    });
    if (result.isDue) {
      upcomingDue += 1;
    }
  }
  return upcomingDue;
}
