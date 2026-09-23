import { describe, expect, it } from "vitest";

import { filterLaborAssignedToMember } from "@/lib/labor-member-visibility";

describe("filterLaborAssignedToMember", () => {
  const entries = [{ id: "e1" }, { id: "e2" }, { id: "e3" }];

  it("keeps only lines the member is assigned to", () => {
    const assignments = [
      { laborEntryId: "e1", memberUserId: "u1" },
      { laborEntryId: "e2", memberUserId: "u2" },
      { laborEntryId: "e3", memberUserId: "u1" },
    ];
    expect(filterLaborAssignedToMember(entries, assignments, "u1")).toEqual([
      { id: "e1" },
      { id: "e3" },
    ]);
  });

  it("returns empty when the member has no assignments", () => {
    const assignments = [
      { laborEntryId: "e1", memberUserId: "u2" },
    ];
    expect(filterLaborAssignedToMember(entries, assignments, "u1")).toEqual(
      [],
    );
  });

  it("ignores assignments with null memberUserId", () => {
    const assignments = [
      { laborEntryId: "e1", memberUserId: null },
      { laborEntryId: "e2", memberUserId: "u1" },
    ];
    expect(filterLaborAssignedToMember(entries, assignments, "u1")).toEqual([
      { id: "e2" },
    ]);
  });

  it("dedupes when a member has multiple assignments on one line", () => {
    const assignments = [
      { laborEntryId: "e1", memberUserId: "u1" },
      { laborEntryId: "e1", memberUserId: "u1" },
    ];
    expect(filterLaborAssignedToMember(entries, assignments, "u1")).toEqual([
      { id: "e1" },
    ]);
  });
});
