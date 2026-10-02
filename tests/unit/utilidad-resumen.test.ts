import { describe, expect, it } from "vitest";

import { utilidadAvailableCents } from "@/lib/calculations/utilidad";
import {
  memberEarningsCents,
  memberMonthSummaryCents,
  monthIncomeCents,
  resumenKindTotals,
  startOfLocalMonth,
  unpaidOwedCents,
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

describe("resumenKindTotals", () => {
  it("sums by kind", () => {
    expect(
      resumenKindTotals([
        { kind: "part_base", amountCents: 8_000 },
        { kind: "part_markup", amountCents: 1_500 },
        { kind: "part_delivery", amountCents: 500 },
        { kind: "labor", amountCents: 3_000 },
      ]),
    ).toEqual({
      partBaseCents: 8_000,
      partMarkupCents: 1_500,
      partDeliveryCents: 500,
      laborCents: 3_000,
    });
  });
});

describe("monthIncomeCents / unpaidOwedCents", () => {
  it("sums liquidation credits in the current month", () => {
    const start = startOfLocalMonth(new Date("2026-10-15T12:00:00"));
    expect(
      monthIncomeCents(
        [
          {
            kind: "liquidation_credit",
            direction: "credit",
            amountCents: 5_000,
            createdAt: "2026-10-02T10:00:00.000Z",
          },
          {
            kind: "liquidation_credit",
            direction: "credit",
            amountCents: 2_000,
            createdAt: "2026-09-20T10:00:00.000Z",
          },
          {
            kind: "nomina_payout",
            direction: "debit",
            amountCents: 1_000,
            createdAt: "2026-10-03T10:00:00.000Z",
          },
        ],
        start,
      ),
    ).toBe(5_000);
  });

  it("splits unpaid by assignee", () => {
    expect(
      unpaidOwedCents([
        { amountCents: 1_000, status: "assigned", assigneeKind: "member" },
        { amountCents: 2_000, status: "assigned", assigneeKind: "provider" },
        { amountCents: 500, status: "free", assigneeKind: null },
        { amountCents: 900, status: "paid", assigneeKind: "member" },
      ]),
    ).toEqual({
      unpaidMembersCents: 1_000,
      unpaidProvidersCents: 2_000,
      unpaidFreeCents: 500,
    });
  });
});

describe("memberMonthSummaryCents", () => {
  it("counts month earned and unpaid owed", () => {
    const start = startOfLocalMonth(new Date("2026-10-15T12:00:00"));
    expect(
      memberMonthSummaryCents(
        [
          {
            amountCents: 1_000,
            status: "assigned",
            createdAt: "2026-10-02T00:00:00.000Z",
            paidAt: null,
          },
          {
            amountCents: 2_000,
            status: "paid",
            createdAt: "2026-09-01T00:00:00.000Z",
            paidAt: "2026-10-05T00:00:00.000Z",
          },
          {
            amountCents: 500,
            status: "paid",
            createdAt: "2026-08-01T00:00:00.000Z",
            paidAt: "2026-08-10T00:00:00.000Z",
          },
        ],
        start,
      ),
    ).toEqual({ monthEarnedCents: 3_000, unpaidCents: 1_000 });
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
