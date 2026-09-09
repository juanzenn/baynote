import { describe, expect, it } from "vitest";

import {
  addDaysIso,
  pickUpcomingSource,
  resolveUpcomingService,
} from "@/lib/calculations/upcoming";

describe("addDaysIso", () => {
  it("adds days across month boundaries", () => {
    expect(addDaysIso("2026-09-08", 30)).toBe("2026-10-08");
    expect(addDaysIso("2026-01-31", 1)).toBe("2026-02-01");
  });
});

describe("resolveUpcomingService", () => {
  const today = "2026-09-08";

  it("is not due with no source", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 50000,
      source: null,
    });
    expect(result.hasData).toBe(false);
    expect(result.isDue).toBe(false);
  });

  it("is due when date is within 30 days", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 10000,
      source: { nextServiceDate: "2026-10-01", nextServiceKm: null },
    });
    expect(result.isDue).toBe(true);
  });

  it("is not due when date is beyond 30 days and km far", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 10000,
      source: { nextServiceDate: "2026-12-01", nextServiceKm: 20000 },
    });
    expect(result.isDue).toBe(false);
  });

  it("is due when km is within 500 of next service km", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 19500,
      source: { nextServiceDate: null, nextServiceKm: 20000 },
    });
    expect(result.isDue).toBe(true);
  });

  it("is due when either window matches", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 10000,
      source: { nextServiceDate: "2026-09-10", nextServiceKm: 50000 },
    });
    expect(result.isDue).toBe(true);
  });

  it("treats completed source with empty next-service as no data", () => {
    const result = resolveUpcomingService({
      todayIso: today,
      currentKm: 50000,
      source: { nextServiceDate: null, nextServiceKm: null },
    });
    expect(result.hasData).toBe(false);
    expect(result.isDue).toBe(false);
  });
});

describe("pickUpcomingSource", () => {
  it("skips non-completed and empty next-service", () => {
    const source = pickUpcomingSource([
      {
        status: "draft",
        nextServiceDate: "2026-10-01",
        nextServiceKm: null,
      },
      {
        status: "completed",
        nextServiceDate: null,
        nextServiceKm: null,
      },
      {
        status: "completed",
        nextServiceDate: "2026-11-01",
        nextServiceKm: 60000,
      },
    ]);
    expect(source).toEqual({
      nextServiceDate: "2026-11-01",
      nextServiceKm: 60000,
    });
  });
});
