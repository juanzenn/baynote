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
    expect(summary.partsSubtotal).toBe(2000);
    expect(summary.laborSubtotal).toBe(5000);
    expect(summary.total).toBe(7000);
  });

  it("uses per-line markup and delivery", () => {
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
    expect(summary.partsSubtotal).toBe(2350);
    expect(summary.laborSubtotal).toBe(1000);
    expect(summary.total).toBe(3350);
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
