import { describe, expect, it } from "vitest";

import { copy } from "@/lib/copy";
import { bpsToPercentString, centsToDollarString, dollarsToCents, percentToBps } from "@/lib/money";
import { settingsToColumns, workshopSettingsSchema } from "@/lib/validations/settings";

describe("money conversion", () => {
  it("parses dollars to integer cents without floats", () => {
    expect(dollarsToCents("24.50")).toBe(2450);
    expect(dollarsToCents("24,50")).toBe(2450);
    expect(dollarsToCents("0")).toBe(0);
    expect(dollarsToCents("0.01")).toBe(1);
  });

  it("formats cents back to a two-decimal dollar string", () => {
    expect(centsToDollarString(2450)).toBe("24.50");
    expect(centsToDollarString(0)).toBe("0.00");
  });

  it("parses percent to basis points", () => {
    expect(percentToBps("0")).toBe(0);
    expect(percentToBps("15")).toBe(1500);
    expect(percentToBps("15.5")).toBe(1550);
  });

  it("formats basis points as percent", () => {
    expect(bpsToPercentString(1500)).toBe("15.00");
    expect(bpsToPercentString(0)).toBe("0.00");
  });

  it("rejects invalid money strings", () => {
    expect(dollarsToCents("")).toBeNull();
    expect(dollarsToCents("-1")).toBeNull();
    expect(dollarsToCents("1.234")).toBeNull();
    expect(percentToBps("abc")).toBeNull();
  });
});

describe("workshop settings schema", () => {
  it("stores markup as bps and labor as cents", () => {
    const parsed = workshopSettingsSchema.parse({
      workshopName: "Taller El Motor",
      markupPercent: "15",
      laborRateDollars: "24.50",
    });
    expect(settingsToColumns(parsed)).toEqual({
      workshopName: "Taller El Motor",
      partsMarkupBps: 1500,
      defaultLaborRateCents: 2450,
    });
  });

  it("allows an empty workshop name and zero rates", () => {
    const parsed = workshopSettingsSchema.parse({
      workshopName: "",
      markupPercent: "0",
      laborRateDollars: "0",
    });
    expect(settingsToColumns(parsed)).toEqual({
      workshopName: "",
      partsMarkupBps: 0,
      defaultLaborRateCents: 0,
    });
  });

  it("rejects a negative labor rate", () => {
    const result = workshopSettingsSchema.safeParse({
      workshopName: "Taller",
      markupPercent: "10",
      laborRateDollars: "-1",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(copy.settings.errors.laborRate);
    }
  });
});
