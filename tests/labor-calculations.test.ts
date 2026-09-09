import { describe, expect, it } from "vitest";

import { laborLineCents } from "@/lib/calculations/labor";

describe("laborLineCents", () => {
  it("computes hourly rate for full hours", () => {
    // 60 min × $50/hr = 5000 cents
    expect(laborLineCents(60, 5000)).toBe(5000);
  });

  it("handles partial hours with round half up", () => {
    // 30 min × $50/hr = 2500
    expect(laborLineCents(30, 5000)).toBe(2500);
    // 1 min × $1/hr (100 cents) = 100/60 ≈ 1.666 → 2
    expect(laborLineCents(1, 100)).toBe(2);
    // 1 min × $0.50/hr (50 cents) = 50/60 ≈ 0.833 → 1
    expect(laborLineCents(1, 50)).toBe(1);
  });
});
