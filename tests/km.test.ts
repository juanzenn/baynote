import { describe, expect, it } from "vitest";

import { decideVehicleKmUpdate, shouldUpdateVehicleKm } from "@/lib/km";

describe("shouldUpdateVehicleKm", () => {
  it("allows higher or equal km", () => {
    expect(shouldUpdateVehicleKm(50000, 45000)).toBe(true);
    expect(shouldUpdateVehicleKm(45000, 45000)).toBe(true);
  });

  it("rejects lower km", () => {
    expect(shouldUpdateVehicleKm(40000, 45000)).toBe(false);
  });
});

describe("decideVehicleKmUpdate", () => {
  it("is noop for non-completed statuses", () => {
    expect(
      decideVehicleKmUpdate({
        status: "draft",
        recordKm: 60000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("noop");
    expect(
      decideVehicleKmUpdate({
        status: "in_progress",
        recordKm: 60000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("noop");
    expect(
      decideVehicleKmUpdate({
        status: "cancelled",
        recordKm: 60000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("noop");
  });

  it("bumps when completed and km is higher", () => {
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 50000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("bump");
  });

  it("warns when completed and km is lower", () => {
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 40000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("warn");
  });

  it("is noop when completed and km is equal", () => {
    expect(
      decideVehicleKmUpdate({
        status: "completed",
        recordKm: 45000,
        vehicleCurrentKm: 45000,
      }),
    ).toBe("noop");
  });
});
