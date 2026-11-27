import { describe, expect, it } from "vitest";

import {
  buildLiquidationReceiptFromUnits,
  buildLiquidationReceiptModel,
  liquidationReceiptAvailable,
  liquidationReceiptFilename,
} from "@/lib/calculations/liquidation-receipt";
import type { LiquidatableUnitRow } from "@/lib/economics-types";

function unit(
  partial: Partial<LiquidatableUnitRow> &
    Pick<
      LiquidatableUnitRow,
      "id" | "kind" | "label" | "amountCents" | "jobTitle"
    >,
): LiquidatableUnitRow {
  return {
    customerId: "c1",
    customerName: "Ana",
    maintenanceRecordId: "m1",
    partId: null,
    laborEntryId: null,
    status: "attached",
    liquidationId: "l1",
    ...partial,
  };
}

describe("liquidationReceiptAvailable", () => {
  it("is true for in_review and completed only", () => {
    expect(liquidationReceiptAvailable("in_progress")).toBe(false);
    expect(liquidationReceiptAvailable("waiting_on_payment")).toBe(false);
    expect(liquidationReceiptAvailable("in_review")).toBe(true);
    expect(liquidationReceiptAvailable("completed")).toBe(true);
    expect(liquidationReceiptAvailable("cancelled")).toBe(false);
  });
});

describe("buildLiquidationReceiptModel", () => {
  it("groups folded lines by job and prefers confirmedAt for the date", () => {
    const model = buildLiquidationReceiptModel({
      workshopName: "Taller Norte",
      customerName: "Ana Pérez",
      confirmedAt: "2026-09-28T15:00:00.000Z",
      clientSubmittedAt: "2026-09-27T12:00:00.000Z",
      paymentMethodLabel: "Pago móvil",
      paymentReference: "123456",
      lines: [
        {
          key: "part:p1",
          group: "part",
          label: "Filtro",
          jobTitle: "Cambio",
          amountCents: 2344,
        },
        {
          key: "labor:lab1",
          group: "labor",
          label: "Mano de obra",
          jobTitle: "Cambio",
          amountCents: 1876,
        },
      ],
    });

    expect(model.workshopName).toBe("Taller Norte");
    expect(model.issuedAtLabel).toBe("28/09/2026");
    expect(model.paymentMethodLabel).toBe("Pago móvil");
    expect(model.paymentReference).toBe("123456");
    expect(model.jobs).toHaveLength(1);
    expect(model.jobs[0]?.totalCents).toBe(4220);
    expect(model.totalCents).toBe(4220);
  });

  it("falls back to clientSubmittedAt when not confirmed", () => {
    const model = buildLiquidationReceiptModel({
      workshopName: "Taller",
      customerName: "Ana",
      confirmedAt: null,
      clientSubmittedAt: "2026-09-20T08:00:00.000Z",
      paymentMethodLabel: null,
      paymentReference: null,
      lines: [],
    });
    expect(model.issuedAtLabel).toBe("20/09/2026");
  });
});

describe("buildLiquidationReceiptFromUnits", () => {
  it("folds part sub-lines before building the receipt", () => {
    const model = buildLiquidationReceiptFromUnits({
      workshopName: "Taller",
      customerName: "Ana",
      confirmedAt: null,
      clientSubmittedAt: "2026-09-20T08:00:00.000Z",
      paymentMethodLabel: "Efectivo",
      paymentReference: null,
      units: [
        unit({
          id: "1",
          kind: "part_base",
          label: "Filtro",
          amountCents: 1200,
          jobTitle: "Cambio",
          partId: "p1",
        }),
        unit({
          id: "2",
          kind: "part_markup",
          label: "Filtro",
          amountCents: 144,
          jobTitle: "Cambio",
          partId: "p1",
        }),
        unit({
          id: "3",
          kind: "labor",
          label: "Mano de obra",
          amountCents: 1000,
          jobTitle: "Cambio",
          laborEntryId: "lab1",
        }),
      ],
    });

    expect(model.jobs[0]?.lines).toEqual([
      { label: "Filtro", amountCents: 1344 },
      { label: "Mano de obra", amountCents: 1000 },
    ]);
    expect(model.totalCents).toBe(2344);
  });
});

describe("liquidationReceiptFilename", () => {
  it("slugifies the customer name and date", () => {
    expect(
      liquidationReceiptFilename({
        customerName: "Ana Pérez",
        issuedAtLabel: "28/09/2026",
      }),
    ).toBe("recibo-ana-perez-28-09-2026.pdf");
  });
});
