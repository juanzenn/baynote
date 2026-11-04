import { describe, expect, it } from "vitest";

import {
  allocateBpsAcrossAmounts,
  allocateInstallmentCents,
  nextInstallmentDueOn,
  paidToDateCents,
  percentBpsFromAmounts,
  remainingCents,
} from "@/lib/calculations/payment-plan";

describe("allocateInstallmentCents", () => {
  it("gives the full total to a single installment", () => {
    expect(allocateInstallmentCents(10_000, [10_000])).toEqual([10_000]);
  });

  it("splits 50/50 evenly", () => {
    expect(allocateInstallmentCents(10_000, [5000, 5000])).toEqual([
      5000, 5000,
    ]);
  });

  it("puts rounding remainder on the last row", () => {
    // 33.33% + 33.33% + 33.34% of $100.00
    expect(allocateInstallmentCents(10_000, [3333, 3333, 3334])).toEqual([
      3333, 3333, 3334,
    ]);
  });

  it("rejects percentages that do not sum to 100%", () => {
    expect(() => allocateInstallmentCents(10_000, [5000, 4000])).toThrow(
      "percent_bps_must_sum_100",
    );
  });
});

describe("percentBpsFromAmounts", () => {
  it("maps the client example ($300 → 100/50/50/20/20/20/40) to bps that sum 100%", () => {
    const amounts = [10_000, 5_000, 5_000, 2_000, 2_000, 2_000, 4_000];
    const bps = percentBpsFromAmounts(amounts);
    expect(bps.reduce((sum, value) => sum + value, 0)).toBe(10_000);
    expect(bps).toEqual([3333, 1667, 1667, 667, 667, 667, 1332]);
  });

  it("gives 100% to a single amount", () => {
    expect(percentBpsFromAmounts([12_345])).toEqual([10_000]);
  });

  it("rejects non-positive amounts", () => {
    expect(() => percentBpsFromAmounts([5000, 0])).toThrow(
      "invalid_installment_amount",
    );
  });
});

describe("allocateBpsAcrossAmounts", () => {
  it("fills the remaining bps budget after a locked paid share", () => {
    // $100 paid of $300 → remaining $200 as 50/50 of remaining → 3333 + 3334 of full order
    const bps = allocateBpsAcrossAmounts([10_000, 10_000], 6667);
    expect(bps.reduce((sum, value) => sum + value, 0)).toBe(6667);
    // round-half-up puts 3334 on the first equal share; last gets remainder
    expect(bps).toEqual([3334, 3333]);
  });

  it("gives the full budget to a single unpaid row", () => {
    expect(allocateBpsAcrossAmounts([20_000], 7000)).toEqual([7000]);
  });
});

describe("paidToDateCents / remainingCents", () => {
  const rows = [
    { status: "paid", amountCents: 3000, paidAmountCents: 3000 },
    { status: "waiting_on_payment", amountCents: 7000 },
  ];

  it("sums only paid installments", () => {
    expect(paidToDateCents(rows)).toBe(3000);
    expect(remainingCents(10_000, rows)).toBe(7000);
  });
});

describe("nextInstallmentDueOn", () => {
  it("returns the earliest open installment date", () => {
    expect(
      nextInstallmentDueOn([
        { status: "paid", seq: 1, dueOn: "2026-01-01" },
        { status: "waiting_on_payment", seq: 2, dueOn: "2026-02-01" },
        { status: "waiting_on_payment", seq: 3, dueOn: "2026-03-01" },
      ]),
    ).toBe("2026-02-01");
  });
});
