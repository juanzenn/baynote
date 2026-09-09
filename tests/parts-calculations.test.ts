import { describe, expect, it } from "vitest";

import { partLineCents } from "@/lib/calculations/parts";
import {
  formatQuantityFromMillis,
  parseQuantityMillis,
} from "@/lib/calculations/quantity";

describe("parseQuantityMillis", () => {
  it("parses integers and up to 3 decimals", () => {
    expect(parseQuantityMillis("1")).toBe(1000);
    expect(parseQuantityMillis("1.5")).toBe(1500);
    expect(parseQuantityMillis("1.250")).toBe(1250);
    expect(parseQuantityMillis("0.001")).toBe(1);
  });

  it("rejects zero, negative, and bad input", () => {
    expect(parseQuantityMillis("0")).toBeNull();
    expect(parseQuantityMillis("-1")).toBeNull();
    expect(parseQuantityMillis("1.2345")).toBeNull();
    expect(parseQuantityMillis("abc")).toBeNull();
  });
});

describe("formatQuantityFromMillis", () => {
  it("trims trailing zeros", () => {
    expect(formatQuantityFromMillis(1000)).toBe("1");
    expect(formatQuantityFromMillis(1500)).toBe("1.5");
    expect(formatQuantityFromMillis(1250)).toBe("1.25");
  });
});

describe("partLineCents", () => {
  it("applies 0% markup", () => {
    // 2 × $10.00 = 2000 cents
    expect(partLineCents("2", 1000, 0)).toBe(2000);
  });

  it("applies markup in bps", () => {
    // 1 × $10.00 × 1.15 (1500 bps) = 1150 cents
    expect(partLineCents("1", 1000, 1500)).toBe(1150);
  });

  it("handles fractional quantity with integer scaling", () => {
    // 1.5 × $10.00 × 1.10 = 1650 cents
    expect(partLineCents("1.5", 1000, 1000)).toBe(1650);
  });

  it("rounds half up", () => {
    // 1 × 1 cent × 1.5% (150 bps) = 1.0015 → rounds to 1
    // 3 × 1 × 10500/10000 = 3.15 → 3
    // Better known case: qty 1, unit 1, markup 5000 bps (50%) → 2? 1*1*15000/10000 = 1.5 → 2
    expect(partLineCents("1", 1, 5000)).toBe(2);
    // 1 × 333 × 10% = 366.3 → 366
    expect(partLineCents("1", 333, 1000)).toBe(366);
  });
});
