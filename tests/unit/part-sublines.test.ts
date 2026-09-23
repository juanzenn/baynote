import { describe, expect, it } from "vitest";

import { partSublineCents } from "@/lib/calculations/part-sublines";

describe("partSublineCents", () => {
  it("splits base, markup, and delivery", () => {
    // 2 × $10.00 = $20.00 base; 10% markup → $22.00 marked up; $3 delivery
    const split = partSublineCents("2", 1000, 1000, 300);
    expect(split.baseCents).toBe(2000);
    expect(split.markupCents).toBe(200);
    expect(split.deliveryCents).toBe(300);
  });

  it("allows zero markup and delivery", () => {
    const split = partSublineCents("1", 500, 0, 0);
    expect(split).toEqual({
      baseCents: 500,
      markupCents: 0,
      deliveryCents: 0,
    });
  });
});
