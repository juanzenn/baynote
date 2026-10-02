import { describe, expect, it } from "vitest";

import {
  buildOweLineDrafts,
  sumOweDraftCents,
} from "@/lib/calculations/owe-lines";

const liquidationId = "11111111-1111-4111-8111-111111111111";
const laborUnitId = "22222222-2222-4222-8222-222222222222";
const markupUnitId = "33333333-3333-4333-8333-333333333333";
const deliveryUnitId = "44444444-4444-4444-8444-444444444444";
const baseUnitId = "55555555-5555-4555-8555-555555555555";
const laborEntryId = "66666666-6666-4666-8666-666666666666";
const assignmentMemberId = "77777777-7777-4777-8777-777777777777";
const assignmentWorkerId = "88888888-8888-4888-8888-888888888888";
const memberUserId = "99999999-9999-4999-8999-999999999999";

describe("buildOweLineDrafts", () => {
  it("auto-assigns labor shares to members and leaves named workers free", () => {
    const drafts = buildOweLineDrafts(
      [
        {
          id: laborUnitId,
          liquidationId,
          kind: "labor",
          label: "Diagnóstico",
          amountCents: 10_000,
          laborEntryId,
        },
      ],
      [
        {
          id: assignmentMemberId,
          laborEntryId,
          memberUserId,
          workerName: null,
          shareBps: 3500,
        },
        {
          id: assignmentWorkerId,
          laborEntryId,
          memberUserId: null,
          workerName: "Carlos",
          shareBps: 2000,
        },
      ],
    );

    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({
      kind: "labor",
      amountCents: 3500,
      status: "assigned",
      assigneeKind: "member",
      memberUserId,
      laborAssignmentId: assignmentMemberId,
    });
    expect(drafts[1]).toMatchObject({
      kind: "labor",
      amountCents: 2000,
      status: "free",
      assigneeKind: null,
      memberUserId: null,
      workerNameSnapshot: "Carlos",
      label: "Diagnóstico · Carlos",
    });
    expect(sumOweDraftCents(drafts)).toBe(5500);
  });

  it("creates free markup and delivery lines; records part_base as shop", () => {
    const drafts = buildOweLineDrafts(
      [
        {
          id: markupUnitId,
          liquidationId,
          kind: "part_markup",
          label: "Filtro · Recargo",
          amountCents: 1500,
          laborEntryId: null,
        },
        {
          id: deliveryUnitId,
          liquidationId,
          kind: "part_delivery",
          label: "Filtro · Entrega",
          amountCents: 500,
          laborEntryId: null,
        },
        {
          id: baseUnitId,
          liquidationId,
          kind: "part_base",
          label: "Filtro · Base",
          amountCents: 8000,
          laborEntryId: null,
        },
      ],
      [],
    );

    expect(drafts).toHaveLength(3);
    expect(drafts.map((d) => d.kind).sort()).toEqual([
      "part_base",
      "part_delivery",
      "part_markup",
    ]);
    const base = drafts.find((d) => d.kind === "part_base");
    expect(base).toMatchObject({
      status: "shop",
      assigneeKind: null,
      amountCents: 8000,
    });
    expect(
      drafts.filter((d) => d.kind !== "part_base").every((d) => d.status === "free"),
    ).toBe(true);
    expect(sumOweDraftCents(drafts)).toBe(10_000);
  });

  it("skips zero-cent labor shares", () => {
    const drafts = buildOweLineDrafts(
      [
        {
          id: laborUnitId,
          liquidationId,
          kind: "labor",
          label: "Tiny",
          amountCents: 1,
          laborEntryId,
        },
      ],
      [
        {
          id: assignmentMemberId,
          laborEntryId,
          memberUserId,
          workerName: null,
          shareBps: 3500,
        },
      ],
    );
    // laborShareCents(1, 3500) === 0
    expect(drafts).toEqual([]);
  });
});
