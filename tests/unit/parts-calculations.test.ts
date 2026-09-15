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
    expect(partLineCents("2", 1000, 0)).toBe(2000);
  });

  it("applies markup in bps", () => {
    expect(partLineCents("1", 1000, 1500)).toBe(1150);
  });

  it("handles fractional quantity with integer scaling", () => {
    expect(partLineCents("1.5", 1000, 1000)).toBe(1650);
  });

  it("rounds half up", () => {
    expect(partLineCents("1", 1, 5000)).toBe(2);
    expect(partLineCents("1", 333, 1000)).toBe(366);
  });

  it("adds flat delivery cost after markup", () => {
    expect(partLineCents("1", 1000, 1000, 200)).toBe(1300);
    expect(partLineCents("1", 0, 0, 500)).toBe(500);
  });
});
