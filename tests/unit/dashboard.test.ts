import { describe, expect, it } from "vitest";

import {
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
});
