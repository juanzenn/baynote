import { describe, expect, it } from "vitest";

import {
  cajaBalanceCents,
  cajaCreditCentsFromUnits,
  clampCajaPage,
  parseCajaPage,
} from "@/lib/calculations/caja";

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

describe("cajaCreditCentsFromUnits", () => {
  it("excludes part_base from the Caja credit", () => {
    expect(
      cajaCreditCentsFromUnits([
        { kind: "part_base", amountCents: 8_000 },
        { kind: "part_markup", amountCents: 1_500 },
        { kind: "part_delivery", amountCents: 500 },
        { kind: "labor", amountCents: 3_000 },
      ]),
    ).toBe(5_000);
  });

  it("returns 0 when only part_base is present", () => {
    expect(
      cajaCreditCentsFromUnits([{ kind: "part_base", amountCents: 2_000 }]),
    ).toBe(0);
  });
});

describe("parseCajaPage / clampCajaPage", () => {
  it("defaults and rejects invalid page params", () => {
    expect(parseCajaPage(undefined)).toBe(1);
    expect(parseCajaPage("")).toBe(1);
    expect(parseCajaPage("0")).toBe(1);
    expect(parseCajaPage("-3")).toBe(1);
    expect(parseCajaPage("abc")).toBe(1);
    expect(parseCajaPage("4")).toBe(4);
  });

  it("clamps into the available page range", () => {
    expect(clampCajaPage(1, 0, 20)).toEqual({ page: 1, totalPages: 1 });
    expect(clampCajaPage(9, 45, 20)).toEqual({ page: 3, totalPages: 3 });
    expect(clampCajaPage(2, 45, 20)).toEqual({ page: 2, totalPages: 3 });
  });
});
