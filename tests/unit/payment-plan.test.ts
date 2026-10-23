import { describe, expect, it } from "vitest";

import {
  allocateInstallmentCents,
  nextInstallmentDueOn,
  paidToDateCents,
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
