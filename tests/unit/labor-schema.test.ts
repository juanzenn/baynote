import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { laborFormSchema, laborToColumns } from "@/lib/validations/labor";

const base = {
  description: "Diagnóstico",
  hours: "1",
  minutes: "30",
  hourlyRateDollars: "40.00",
  notes: "",
};

describe("labor form schema", () => {
  it("accepts hours and minutes and maps duration", () => {
    const result = laborFormSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (!result.success) return;
    const columns = laborToColumns(result.data);
    expect(columns.duration_minutes).toBe(90);
    expect(columns.hourly_rate_cents).toBe(4000);
  });

  it("rejects blank description", () => {
    const result = laborFormSchema.safeParse({ ...base, description: " " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        copy.labor.errors.description,
      );
    }
  });

  it("rejects zero duration", () => {
    const result = laborFormSchema.safeParse({
      ...base,
      hours: "0",
      minutes: "0",
    });
    expect(result.success).toBe(false);
  });

  it("rejects minutes >= 60", () => {
    const result = laborFormSchema.safeParse({ ...base, minutes: "60" });
    expect(result.success).toBe(false);
  });
});
