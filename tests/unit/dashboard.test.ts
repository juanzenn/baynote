import { describe, expect, it } from "vitest";

import {
  countVehiclesUpcomingDue,
  indexLatestUpcomingByVehicle,
  pickUpcomingSource,
  resolveUpcomingService,
} from "@/lib/calculations/upcoming";

/**
 * Dashboard upcoming count must use the same due windows as vehicle detail.
 * Month bounds and aggregation live in lib/dashboard.ts (server-only).
 */
describe("dashboard upcoming reuse", () => {
  it("counts a vehicle as due with the shared helper", () => {
    const source = pickUpcomingSource([
      {
        status: "completed",
        nextServiceDate: "2026-09-20",
        nextServiceKm: null,
      },
    ]);
    const result = resolveUpcomingService({
      todayIso: "2026-09-08",
      currentKm: 10_000,
      source,
    });
    expect(result.isDue).toBe(true);
    expect(result.hasData).toBe(true);
  });

  it("does not count far-future dates as due", () => {
    const result = resolveUpcomingService({
      todayIso: "2026-09-08",
      currentKm: 10_000,
      source: {
        nextServiceDate: "2026-12-01",
        nextServiceKm: null,
      },
    });
    expect(result.isDue).toBe(false);
  });

  it("indexes only the latest next-service row per vehicle", () => {
    const byVehicle = indexLatestUpcomingByVehicle([
      {
        vehicleId: "v1",
        nextServiceDate: "2026-09-20",
        nextServiceKm: null,
      },
      {
        vehicleId: "v1",
        nextServiceDate: "2026-08-01",
        nextServiceKm: 50_000,
      },
      {
        vehicleId: "v2",
        nextServiceDate: null,
        nextServiceKm: 80_000,
      },
    ]);
    expect(byVehicle.get("v1")).toEqual({
      nextServiceDate: "2026-09-20",
      nextServiceKm: null,
    });
    expect(byVehicle.get("v2")).toEqual({
      nextServiceDate: null,
      nextServiceKm: 80_000,
    });
  });

  it("counts due vehicles from the indexed sources", () => {
    const sourceByVehicleId = indexLatestUpcomingByVehicle([
      {
        vehicleId: "due",
        nextServiceDate: "2026-09-20",
        nextServiceKm: null,
      },
      {
        vehicleId: "later",
        nextServiceDate: "2026-12-01",
        nextServiceKm: null,
      },
    ]);
    const count = countVehiclesUpcomingDue({
      todayIso: "2026-09-08",
      vehicles: [
        { id: "due", currentKm: 10_000 },
        { id: "later", currentKm: 10_000 },
        { id: "none", currentKm: 10_000 },
      ],
      sourceByVehicleId,
    });
    expect(count).toBe(1);
  });
});
