import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { vehicleFormSchema } from "@/lib/validations/vehicles";

const base = {
  make: "Toyota",
  model: "Corolla",
  year: String(new Date().getFullYear()),
  currentKm: "45000",
  registration: "",
  vin: "",
  color: "",
  fuelType: "gasoline",
  transmission: "automatic",
  nickname: "",
  notes: "",
};

describe("vehicle form schema", () => {
  it("accepts required fields", () => {
    const result = vehicleFormSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.currentKm).toBe(45000);
      expect(result.data.registration).toBeNull();
    }
  });

  it("rejects a year below 1950", () => {
    const result = vehicleFormSchema.safeParse({ ...base, year: "1949" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.vehicles.errors.year);
    }
  });

  it("rejects a year more than current year + 1", () => {
    const result = vehicleFormSchema.safeParse({
      ...base,
      year: String(new Date().getFullYear() + 2),
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative km", () => {
    const result = vehicleFormSchema.safeParse({ ...base, currentKm: "-1" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        copy.vehicles.errors.currentKm,
      );
    }
  });

  it("rejects a blank make", () => {
    const result = vehicleFormSchema.safeParse({ ...base, make: "  " });
    expect(result.success).toBe(false);
  });
});
