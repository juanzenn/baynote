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
  it("requires member or worker name", () => {
    expect(
      laborAssignmentFormSchema.safeParse({
        laborRoleId: "",
        memberUserId: "",
        workerName: "",
        sharePercent: "35",
      }).success,
    ).toBe(false);
  });

  it("accepts a workshop member assignment", () => {
    const memberId = "11111111-1111-1111-1111-111111111111";
    const parsed = laborAssignmentFormSchema.parse({
      laborRoleId: "",
      memberUserId: memberId,
      workerName: "",
      sharePercent: "35.00",
    });
    expect(laborAssignmentToColumns(parsed)).toEqual({
      laborRoleId: null,
      memberUserId: memberId,
      workerName: null,
      shareBps: 3500,
    });
  });

  it("accepts a named worker without account", () => {
    const parsed = laborAssignmentFormSchema.parse({
      laborRoleId: "",
      memberUserId: "",
      workerName: "Carlos",
      sharePercent: "20",
    });
    expect(laborAssignmentToColumns(parsed).workerName).toBe("Carlos");
    expect(laborAssignmentToColumns(parsed).shareBps).toBe(2000);
  });
});
