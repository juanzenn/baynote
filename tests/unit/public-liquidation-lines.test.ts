import { describe, expect, it } from "vitest";

import { foldPublicLiquidationLines } from "@/lib/calculations/public-liquidation-lines";

describe("foldPublicLiquidationLines", () => {
  it("folds part sub-lines into one amount and groups parts before labor", () => {
    const lines = foldPublicLiquidationLines([
      {
        id: "1",
        kind: "part_base",
        label: "Filtro",
        amountCents: 1200,
        jobTitle: "Cambio",
        partId: "p1",
        laborEntryId: null,
      },
      {
        id: "2",
        kind: "part_markup",
        label: "Filtro",
        amountCents: 144,
        jobTitle: "Cambio",
        partId: "p1",
        laborEntryId: null,
      },
      {
        id: "3",
        kind: "part_delivery",
        label: "Filtro",
        amountCents: 1000,
        jobTitle: "Cambio",
        partId: "p1",
        laborEntryId: null,
      },
      {
        id: "4",
        kind: "labor",
        label: "Mano de obra",
        amountCents: 1876,
        jobTitle: "Cambio",
        partId: null,
        laborEntryId: "lab1",
      },
    ]);

    expect(lines).toEqual([
      {
        key: "part:p1",
        group: "part",
        label: "Filtro",
        jobTitle: "Cambio",
        amountCents: 2344,
        brand: null,
        notes: null,
      },
      {
        key: "labor:lab1",
        group: "labor",
        label: "Mano de obra",
        jobTitle: "Cambio",
        amountCents: 1876,
        brand: null,
        notes: null,
      },
    ]);
  });

  it("keeps part brand and notes on the folded display line", () => {
    const lines = foldPublicLiquidationLines([
      {
        id: "1",
        kind: "part_base",
        label: "Filtro",
        amountCents: 1200,
        jobTitle: "Cambio",
        partId: "p1",
        laborEntryId: null,
        brand: "Mann",
        notes: "OEM",
      },
      {
        id: "2",
        kind: "part_markup",
        label: "Filtro",
        amountCents: 144,
        jobTitle: "Cambio",
        partId: "p1",
        laborEntryId: null,
        brand: "Mann",
        notes: "OEM",
      },
    ]);

    expect(lines[0]).toMatchObject({
      key: "part:p1",
      label: "Filtro",
      amountCents: 1344,
      brand: "Mann",
      notes: "OEM",
    });
  });

  it("folds part kinds even when partId is missing", () => {
    const lines = foldPublicLiquidationLines([
      {
        id: "1",
        kind: "part_base",
        label: "Aceite",
        amountCents: 2800,
        jobTitle: "Cambio",
        partId: null,
        laborEntryId: null,
      },
      {
        id: "2",
        kind: "part_markup",
        label: "Aceite",
        amountCents: 336,
        jobTitle: "Cambio",
        partId: null,
        laborEntryId: null,
      },
      {
        id: "3",
        kind: "labor",
        label: "Prueba",
        amountCents: 2500,
        jobTitle: "Frenos",
        partId: null,
        laborEntryId: "lab2",
      },
    ]);

    expect(lines).toEqual([
      {
        key: "part:label:Aceite:Cambio",
        group: "part",
        label: "Aceite",
        jobTitle: "Cambio",
        amountCents: 3136,
        brand: null,
        notes: null,
      },
      {
        key: "labor:lab2",
        group: "labor",
        label: "Prueba",
        jobTitle: "Frenos",
        amountCents: 2500,
        brand: null,
        notes: null,
      },
    ]);
  });
});
