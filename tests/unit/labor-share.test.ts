import { describe, expect, it } from "vitest";

import { laborShareCents } from "@/lib/calculations/labor-share";

describe("laborShareCents", () => {
  it("computes 35% of labor total", () => {
    // $100.00 × 35% = $35.00
    expect(laborShareCents(10_000, 3500)).toBe(3500);
  });

  it("rounds half up on fractional cents", () => {
    // 100 × 3333 / 10000 = 33.33 → 33
    expect(laborShareCents(100, 3333)).toBe(33);
    // 1 × 3500 / 10000 = 0.35 → 0? wait 0.35 rounds to 0 with half-up? 
    // roundHalfUp(3500, 10000) = trunc((3500 + 5000)/10000) = trunc(0.85) = 0
    expect(laborShareCents(1, 3500)).toBe(0);
    // 3 × 3500 / 10000 = 1.05 → 1
    expect(laborShareCents(3, 3500)).toBe(1);
  });
});
