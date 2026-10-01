import { describe, expect, it } from "vitest";

import { utilidadAvailableCents } from "@/lib/calculations/utilidad";
import {
  memberEarningsCents,
  partsVsProfitCents,
  resumenKindTotals,
} from "@/lib/calculations/resumen";

describe("utilidadAvailableCents", () => {
  it("subtracts unpaid person payables from Caja balance", () => {
    expect(
      utilidadAvailableCents({
        cajaBalanceCents: 10_000,
        unpaidPersonPayablesCents: 3_500,
      }),
    ).toBe(6_500);
  });

  it("floors at zero when reserved exceeds balance", () => {
    expect(
      utilidadAvailableCents({
        cajaBalanceCents: 1_000,
        unpaidPersonPayablesCents: 2_500,
      }),
    ).toBe(0);
  });

  it("ignores negative reserved inputs", () => {
    expect(
      utilidadAvailableCents({
        cajaBalanceCents: 500,
        unpaidPersonPayablesCents: -100,
      }),
    ).toBe(500);
  });
});

describe("resumenKindTotals / partsVsProfitCents", () => {
  it("splits part_base from profit-like kinds", () => {
    const totals = resumenKindTotals([
      { kind: "part_base", amountCents: 8_000 },
      { kind: "part_markup", amountCents: 1_500 },
      { kind: "part_delivery", amountCents: 500 },
      { kind: "labor", amountCents: 3_000 },
    ]);
    expect(totals).toEqual({
      partBaseCents: 8_000,
      partMarkupCents: 1_500,
      partDeliveryCents: 500,
      laborCents: 3_000,
    });
    expect(partsVsProfitCents(totals)).toEqual({
      partsCents: 8_000,
      profitCents: 5_000,
    });
  });

  it("skips non-positive amounts", () => {
    expect(
      resumenKindTotals([
        { kind: "labor", amountCents: 0 },
        { kind: "part_base", amountCents: -10 },
      ]),
    ).toEqual({
      partBaseCents: 0,
      partMarkupCents: 0,
      partDeliveryCents: 0,
      laborCents: 0,
    });
  });
});

describe("memberEarningsCents", () => {
  it("sums assigned and paid separately", () => {
    expect(
      memberEarningsCents([
        { amountCents: 1_000, status: "assigned" },
        { amountCents: 2_000, status: "paid" },
        { amountCents: 500, status: "assigned" },
        { amountCents: 100, status: "free" },
      ]),
    ).toEqual({ unpaidCents: 1_500, paidCents: 2_000 });
  });
});
