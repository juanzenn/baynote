import { describe, expect, it } from "vitest";

import {
  laborExcessCents,
  memberLaborCommissionCents,
  memberLaborShareCentsByEntry,
  type AssignmentForShare,
  type LaborLineForShare,
} from "@/lib/calculations/labor-share";

const lines: LaborLineForShare[] = [
  { id: "e1", durationMinutes: 60, hourlyRateCents: 10_000 }, // $100
  { id: "e2", durationMinutes: 30, hourlyRateCents: 10_000 }, // $50
];

function assignment(
  partial: Pick<AssignmentForShare, "laborEntryId" | "memberUserId" | "shareBps">,
): AssignmentForShare {
  return partial;
}

describe("memberLaborCommissionCents", () => {
  it("sums one member's shares across lines", () => {
    const rows = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 3500,
      }),
      assignment({
        laborEntryId: "e2",
        memberUserId: "u1",
        shareBps: 2000,
      }),
      assignment({
        laborEntryId: "e1",
        memberUserId: "u2",
        shareBps: 1500,
      }),
    ];
    // 35% of $100 = $35; 20% of $50 = $10 → $45
    expect(memberLaborCommissionCents(lines, rows, "u1")).toBe(4500);
  });

  it("returns 0 when the member has no assignments", () => {
    const rows = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u2",
        shareBps: 5000,
      }),
    ];
    expect(memberLaborCommissionCents(lines, rows, "u1")).toBe(0);
  });
});

describe("memberLaborShareCentsByEntry", () => {
  it("maps per-line commission for one member", () => {
    const rows = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 3500,
      }),
      assignment({
        laborEntryId: "e2",
        memberUserId: "u1",
        shareBps: 2000,
      }),
      assignment({
        laborEntryId: "e1",
        memberUserId: "u2",
        shareBps: 1500,
      }),
    ];
    expect(
      Object.fromEntries(
        memberLaborShareCentsByEntry(lines, rows, "u1").entries(),
      ),
    ).toEqual({ e1: 3500, e2: 1000 });
  });

  it("sums multiple assignments on the same line", () => {
    const rows = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 2000,
      }),
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 1500,
      }),
    ];
    expect(memberLaborShareCentsByEntry(lines, rows, "u1").get("e1")).toBe(
      3500,
    );
  });
});

describe("laborExcessCents", () => {
  it("is full labor when nothing is assigned", () => {
    // $100 + $50 = $150
    expect(laborExcessCents(lines, [])).toBe(15_000);
  });

  it("is labor minus all assignment amounts", () => {
    const rows = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 3500,
      }),
      assignment({
        laborEntryId: "e1",
        memberUserId: "u2",
        shareBps: 1500,
      }),
      assignment({
        laborEntryId: "e2",
        memberUserId: "u1",
        shareBps: 2000,
      }),
    ];
    // Assigned: $35 + $15 + $10 = $60; excess $150 − $60 = $90
    expect(laborExcessCents(lines, rows)).toBe(9000);
  });

  it("can be negative when shares exceed labor", () => {
    const over = [
      assignment({
        laborEntryId: "e1",
        memberUserId: "u1",
        shareBps: 10_000,
      }),
      assignment({
        laborEntryId: "e1",
        memberUserId: "u2",
        shareBps: 10_000,
      }),
    ];
    // $100 + $100 assigned against $150 labor → −$50
    expect(laborExcessCents(lines, over)).toBe(-5000);
  });
});
