import { describe, expect, it } from "vitest";

import {
  groupAssignmentsByLaborEntry,
  type LaborAssignmentRow,
} from "@/lib/labor-assignment-types";

function row(
  partial: Pick<LaborAssignmentRow, "id" | "laborEntryId"> &
    Partial<LaborAssignmentRow>,
): LaborAssignmentRow {
  return {
    maintenanceRecordId: "rec",
    laborRoleId: null,
    laborRoleName: null,
    memberUserId: "u1",
    memberDisplayName: "Ada",
    workerName: null,
    shareBps: 3500,
    sortOrder: 0,
    ...partial,
  };
}

describe("groupAssignmentsByLaborEntry", () => {
  it("groups rows under their labor entry id", () => {
    const grouped = groupAssignmentsByLaborEntry([
      row({ id: "a1", laborEntryId: "e1", shareBps: 3500 }),
      row({ id: "a2", laborEntryId: "e1", shareBps: 1500 }),
      row({ id: "a3", laborEntryId: "e2", shareBps: 5000 }),
    ]);

    expect([...grouped.keys()]).toEqual(["e1", "e2"]);
    expect(grouped.get("e1")?.map((r) => r.id)).toEqual(["a1", "a2"]);
    expect(grouped.get("e2")?.map((r) => r.id)).toEqual(["a3"]);
  });

  it("returns an empty map for no assignments", () => {
    expect(groupAssignmentsByLaborEntry([]).size).toBe(0);
  });
});
