import { describe, expect, it } from "vitest";

import {
  laborRoleFormSchema,
  laborRoleToColumns,
} from "@/lib/validations/labor-roles";
import {
  laborAssignmentFormSchema,
  laborAssignmentToColumns,
} from "@/lib/validations/labor-assignments";

describe("laborRoleFormSchema", () => {
  it("accepts a named role with percentage", () => {
    const parsed = laborRoleFormSchema.parse({
      name: "Trabajador principal",
      sharePercent: "35.00",
    });
    expect(laborRoleToColumns(parsed)).toEqual({
      name: "Trabajador principal",
      default_share_bps: 3500,
    });
  });

  it("rejects zero and over-100 shares", () => {
    expect(
      laborRoleFormSchema.safeParse({ name: "X", sharePercent: "0" }).success,
    ).toBe(false);
    expect(
      laborRoleFormSchema.safeParse({ name: "X", sharePercent: "100.01" })
        .success,
    ).toBe(false);
  });
});

describe("laborAssignmentFormSchema", () => {
  it("requires a workshop member", () => {
    expect(
      laborAssignmentFormSchema.safeParse({
        laborRoleId: "",
        memberUserId: "",
        sharePercent: "35",
      }).success,
    ).toBe(false);
  });

  it("accepts a workshop member assignment", () => {
    const memberId = "11111111-1111-1111-1111-111111111111";
    const parsed = laborAssignmentFormSchema.parse({
      laborRoleId: "",
      memberUserId: memberId,
      sharePercent: "35.00",
    });
    expect(laborAssignmentToColumns(parsed)).toEqual({
      laborRoleId: null,
      memberUserId: memberId,
      workerName: null,
      shareBps: 3500,
    });
  });
});
