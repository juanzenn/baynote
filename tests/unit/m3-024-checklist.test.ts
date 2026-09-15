import { describe, expect, it } from "vitest";

import { laborLineCents } from "@/lib/calculations/labor";
import { partLineCents } from "@/lib/calculations/parts";
import { recordCostSummary } from "@/lib/calculations/summary";
import { resolveUpcomingService } from "@/lib/calculations/upcoming";
import { decideVehicleKmUpdate } from "@/lib/km";
import { dollarsToCents, roundHalfUp } from "@/lib/money";
import { customerFormSchema } from "@/lib/validations/customers";
import { partFormSchema } from "@/lib/validations/parts";
import { vehicleFormSchema } from "@/lib/validations/vehicles";

/**
 * Close-out suite for GitHub issue #25 (unit tests).
 * Keeps one place that asserts every AC item still passes.
 */
describe("024 checklist — money & markup", () => {
  it("part line: 0% markup", () => {
    expect(partLineCents("2", 1000, 0)).toBe(2000);
  });

  it("part line: bps markup and round half up", () => {
    expect(partLineCents("1", 1, 5000)).toBe(2);
    expect(partLineCents("1", 1000, 1500)).toBe(1150);
  });

  it("labor line from minutes + hourly cents", () => {
    expect(laborLineCents(90, 4000)).toBe(6000);
  });

  it("record total = parts + labor", () => {
    const summary = recordCostSummary(
      [{ quantity: "1", unitCostCents: 1000, markupBps: 0 }],
      [{ durationMinutes: 60, hourlyRateCents: 2000 }],
    );
    expect(summary.total).toBe(3000);
  });

  it("roundHalfUp divides with half-up", () => {
    expect(roundHalfUp(15, 10)).toBe(2);
    expect(roundHalfUp(14, 10)).toBe(1);
    expect(dollarsToCents("12.50")).toBe(1250);
  });
});

describe("024 checklist — upcoming due", () => {
  const today = "2026-09-08";

  it("date window", () => {
    expect(
      resolveUpcomingService({
        todayIso: today,
        currentKm: 0,
        source: { nextServiceDate: "2026-09-20", nextServiceKm: null },
      }).isDue,
    ).toBe(true);
  });

  it("km window", () => {
    expect(
      resolveUpcomingService({
        todayIso: today,
        currentKm: 99500,
        source: { nextServiceDate: null, nextServiceKm: 100000 },
      }).isDue,
    ).toBe(true);
  });

  it("both windows", () => {
    expect(
      resolveUpcomingService({
        todayIso: today,
        currentKm: 99500,
        source: { nextServiceDate: "2026-09-10", nextServiceKm: 100000 },
      }).isDue,
    ).toBe(true);
  });

  it("neither window", () => {
    expect(
      resolveUpcomingService({
        todayIso: today,
        currentKm: 10000,
        source: { nextServiceDate: "2027-01-01", nextServiceKm: 200000 },
      }).isDue,
    ).toBe(false);
  });
});

describe("024 checklist — km helper", () => {
  it("higher / equal / lower", () => {
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 2,
        vehicleCurrentKm: 1,
      }),
    ).toBe("bump");
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 1,
        vehicleCurrentKm: 1,
      }),
    ).toBe("noop");
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 0,
        vehicleCurrentKm: 1,
      }),
    ).toBe("warn");
  });
});

describe("024 checklist — Zod schemas", () => {
  it("customer requires phone or email", () => {
    expect(
      customerFormSchema.safeParse({
        name: "Ana",
        phone: "04141234567",
        email: "",
        address: "",
        notes: "",
        preferredContact: "phone",
      }).success,
    ).toBe(true);
    expect(
      customerFormSchema.safeParse({
        name: "Ana",
        phone: "",
        email: "",
        address: "",
        notes: "",
        preferredContact: "either",
      }).success,
    ).toBe(false);
  });

  it("non-negative km and quantity > 0", () => {
    expect(
      vehicleFormSchema.safeParse({
        make: "Toyota",
        model: "Corolla",
        year: String(new Date().getFullYear()),
        currentKm: "-1",
        registration: "",
        vin: "",
        color: "",
        fuelType: "",
        transmission: "",
        nickname: "",
        notes: "",
      }).success,
    ).toBe(false);
    expect(
      partFormSchema.safeParse({
        name: "Filtro",
        partNumber: "",
        brand: "",
        quantity: "0",
        unitCostDollars: "1.00",
        markupPercent: "0",
        deliveryCostDollars: "0",
        notes: "",
      }).success,
    ).toBe(false);
    expect(
      partFormSchema.safeParse({
        name: "Filtro",
        partNumber: "",
        brand: "",
        quantity: "1",
        unitCostDollars: "1.00",
        markupPercent: "15",
        deliveryCostDollars: "0.00",
        notes: "",
      }).success,
    ).toBe(true);
  });
});
