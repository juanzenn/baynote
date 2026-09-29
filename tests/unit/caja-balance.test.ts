import { describe, expect, it } from "vitest";

import { cajaBalanceCents } from "@/lib/calculations/caja";

describe("cajaBalanceCents", () => {
  it("sums credits minus debits", () => {
    expect(
      cajaBalanceCents([
        { direction: "credit", amountCents: 10_000 },
        { direction: "credit", amountCents: 2_500 },
        { direction: "debit", amountCents: 3_000 },
      ]),
    ).toBe(9_500);
  });

  it("returns 0 for an empty ledger", () => {
    expect(cajaBalanceCents([])).toBe(0);
  });

  it("can go negative when debits exceed credits", () => {
    expect(
      cajaBalanceCents([
        { direction: "credit", amountCents: 100 },
        { direction: "debit", amountCents: 250 },
      ]),
    ).toBe(-150);
  });
});
