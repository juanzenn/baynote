import { describe, expect, it } from "vitest";

import {
  formatRecordMoneyDisplay,
  recordCostSummary,
} from "@/lib/calculations/summary";

describe("recordCostSummary", () => {
  it("sums parts and labor", () => {
    const summary = recordCostSummary(
      [{ quantity: "2", unitCostCents: 1000, markupBps: 0 }],
      [{ durationMinutes: 60, hourlyRateCents: 5000 }],
    );
    expect(summary.partsBase).toBe(2000);
    expect(summary.partsMarkup).toBe(0);
    expect(summary.partsDelivery).toBe(0);
    expect(summary.partsSubtotal).toBe(2000);
    expect(summary.laborSubtotal).toBe(5000);
    expect(summary.total).toBe(7000);
  });

  it("breaks out base, recargo, and delivery from per-line fields", () => {
    const summary = recordCostSummary(
      [
        { quantity: "1", unitCostCents: 1000, markupBps: 1000 },
        {
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 0,
          deliveryCostCents: 250,
        },
      ],
      [{ durationMinutes: 60, hourlyRateCents: 1000 }],
    );
    // base: 1000 + 1000 = 2000
    expect(summary.partsBase).toBe(2000);
    // markup: (1100-1000) + (1000-1000) = 100
    expect(summary.partsMarkup).toBe(100);
    expect(summary.partsDelivery).toBe(250);
    // parts: 1100 + 1000+250 = 2350
    expect(summary.partsSubtotal).toBe(2350);
    expect(summary.laborSubtotal).toBe(1000);
    expect(summary.total).toBe(3350);
  });

  it("uses per-line markup and delivery", () => {
    const summary = recordCostSummary(
      [
        {
          quantity: "1",
          unitCostCents: 1000,
          markupBps: 2000, // 20% → marked up 1200
          deliveryCostCents: 250,
        },
        {
          quantity: "2",
          unitCostCents: 500,
          markupBps: 0,
          deliveryCostCents: 100,
        },
      ],
      [],
    );
    // base: 1000 + 1000 = 2000
    expect(summary.partsBase).toBe(2000);
    // markup: (1200-1000) + (1000-1000) = 200
    expect(summary.partsMarkup).toBe(200);
    expect(summary.partsDelivery).toBe(350);
    // parts subtotal: 1200+250 + 1000+100 = 2550
    expect(summary.partsSubtotal).toBe(2550);
    expect(summary.laborSubtotal).toBe(0);
    expect(summary.total).toBe(2550);
  });
});

describe("formatRecordMoneyDisplay", () => {
  const fmt = (c: number) => `$${c}`;

  it("shows dash for non-completed", () => {
    expect(formatRecordMoneyDisplay("draft", 100, fmt)).toBe("—");
    expect(formatRecordMoneyDisplay("in_progress", 100, fmt)).toBe("—");
    expect(formatRecordMoneyDisplay("cancelled", 100, fmt)).toBe("—");
  });

  it("shows money for completed", () => {
    expect(formatRecordMoneyDisplay("completed", 0, fmt)).toBe("$0");
    expect(formatRecordMoneyDisplay("completed", 250, fmt)).toBe("$250");
  });
});
