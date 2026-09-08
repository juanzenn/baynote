import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { shouldUpdateVehicleKm } from "@/lib/km";
import {
  formatDateDisplay,
  maintenanceFormSchema,
} from "@/lib/validations/maintenance";

const base = {
  vehicleId: "11111111-1111-4111-8111-111111111111",
  title: "Cambio de aceite",
  description: "Aceite 5W-30 y filtro.",
  date: "08/09/2026",
  km: "45000",
  status: "draft" as const,
  ownerNotes: "",
  internalNotes: "",
  nextServiceDate: "",
  nextServiceKm: "",
};

describe("maintenance form schema", () => {
  it("accepts required fields and defaults status", () => {
    const { status: _status, ...withoutStatus } = base;
    const result = maintenanceFormSchema.safeParse(withoutStatus);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date).toBe("2026-09-08");
      expect(result.data.km).toBe(45000);
      expect(result.data.status).toBe("draft");
    }
  });

  it("accepts ISO dates", () => {
    const result = maintenanceFormSchema.safeParse({
      ...base,
      date: "2026-09-08",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date).toBe("2026-09-08");
    }
  });

  it("rejects blank title", () => {
    const result = maintenanceFormSchema.safeParse({ ...base, title: "  " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        copy.maintenance.errors.title,
      );
    }
  });

  it("rejects negative km", () => {
    const result = maintenanceFormSchema.safeParse({ ...base, km: "-1" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid date", () => {
    const result = maintenanceFormSchema.safeParse({
      ...base,
      date: "32/13/2026",
    });
    expect(result.success).toBe(false);
  });
});

describe("formatDateDisplay", () => {
  it("formats ISO to DD/MM/YYYY", () => {
    expect(formatDateDisplay("2026-09-08")).toBe("08/09/2026");
  });
});

describe("shouldUpdateVehicleKm", () => {
  it("updates when record km is higher or equal", () => {
    expect(shouldUpdateVehicleKm(50000, 45000)).toBe(true);
    expect(shouldUpdateVehicleKm(45000, 45000)).toBe(true);
  });

  it("does not update when record km is lower", () => {
    expect(shouldUpdateVehicleKm(40000, 45000)).toBe(false);
  });
});
