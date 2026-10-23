import { describe, expect, it } from "vitest";

import {
  groupLiquidationUnits,
  groupLiquidationUnitsByJob,
  groupSelectionState,
} from "@/lib/liquidation-line-groups";
import type { LiquidatableUnitRow } from "@/lib/economics-types";

function unit(
  partial: Partial<LiquidatableUnitRow> &
    Pick<LiquidatableUnitRow, "id" | "kind" | "label" | "amountCents">,
): LiquidatableUnitRow {
  return {
    customerId: "c1",
    customerName: "Cliente",
    maintenanceRecordId: "m1",
    jobTitle: "Trabajo",
    partId: null,
    laborEntryId: null,
    status: "attached",
    liquidationId: "l1",
    ...partial,
  };
}

describe("groupLiquidationUnits", () => {
  it("groups part sub-lines under one primary and orders kinds", () => {
    const groups = groupLiquidationUnits([
      unit({
        id: "1",
        partId: "p1",
        kind: "part_delivery",
        label: "Filtro",
        amountCents: 100,
      }),
      unit({
        id: "2",
        partId: "p1",
        kind: "part_base",
        label: "Filtro",
        amountCents: 1000,
      }),
      unit({
        id: "3",
        partId: "p1",
        kind: "part_markup",
        label: "Filtro",
        amountCents: 120,
      }),
      unit({
        id: "4",
        laborEntryId: "lab1",
        kind: "labor",
        label: "Mano de obra",
        amountCents: 500,
      }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]?.label).toBe("Filtro");
    expect(groups[0]?.units.map((u) => u.kind)).toEqual([
      "part_base",
      "part_markup",
      "part_delivery",
    ]);
    expect(groups[0]?.totalCents).toBe(1220);
    expect(groups[0]?.brand).toBeNull();
    expect(groups[0]?.notes).toBeNull();
    expect(groups[1]?.label).toBe("Mano de obra");
  });

  it("carries live-joined brand and notes onto part groups", () => {
    const groups = groupLiquidationUnits([
      unit({
        id: "1",
        partId: "p1",
        kind: "part_base",
        label: "Filtro",
        amountCents: 1000,
        brand: "Mann",
        notes: "OEM",
      }),
      unit({
        id: "2",
        partId: "p1",
        kind: "part_markup",
        label: "Filtro",
        amountCents: 120,
        brand: "Mann",
        notes: "OEM",
      }),
    ]);

    expect(groups[0]).toMatchObject({
      label: "Filtro",
      brand: "Mann",
      notes: "OEM",
      totalCents: 1120,
    });
  });
});

describe("groupLiquidationUnitsByJob", () => {
  it("nests line groups under each maintenance job", () => {
    const jobs = groupLiquidationUnitsByJob([
      unit({
        id: "1",
        partId: "p1",
        kind: "part_base",
        label: "Filtro",
        amountCents: 1000,
        maintenanceRecordId: "job-a",
        jobTitle: "Frenos",
      }),
      unit({
        id: "2",
        laborEntryId: "lab1",
        kind: "labor",
        label: "Mano de obra",
        amountCents: 500,
        maintenanceRecordId: "job-a",
        jobTitle: "Frenos",
      }),
      unit({
        id: "3",
        partId: "p2",
        kind: "part_base",
        label: "Aceite",
        amountCents: 200,
        maintenanceRecordId: "job-b",
        jobTitle: "Aceite",
      }),
    ]);

    expect(jobs).toHaveLength(2);
    expect(jobs.map((job) => job.jobTitle)).toEqual(["Aceite", "Frenos"]);
    expect(jobs[1]?.lines).toHaveLength(2);
    expect(jobs[1]?.totalCents).toBe(1500);
    expect(jobs[0]?.totalCents).toBe(200);
  });
});

describe("groupSelectionState", () => {
  const group = groupLiquidationUnits([
    unit({
      id: "a",
      partId: "p1",
      kind: "part_base",
      label: "X",
      amountCents: 1,
    }),
    unit({
      id: "b",
      partId: "p1",
      kind: "part_markup",
      label: "X",
      amountCents: 1,
    }),
  ])[0]!;

  it("reports all / some / none", () => {
    expect(groupSelectionState(group, new Set(["a", "b"]))).toBe("all");
    expect(groupSelectionState(group, new Set(["a"]))).toBe("some");
    expect(groupSelectionState(group, new Set())).toBe("none");
  });
});
