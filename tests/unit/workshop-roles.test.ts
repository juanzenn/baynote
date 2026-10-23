import { describe, expect, it } from "vitest";

import { canAccessSettingsSection } from "@/lib/settings-sections";
import {
  assignableWorkshopRoles,
  isManagerRole,
  isOwnerRole,
  parseWorkshopRole,
} from "@/lib/workshop-roles";

describe("workshop roles", () => {
  it("treats owner and administrator as managers", () => {
    expect(isManagerRole("owner")).toBe(true);
    expect(isManagerRole("administrator")).toBe(true);
    expect(isManagerRole("member")).toBe(false);
    expect(isManagerRole(null)).toBe(false);
  });

  it("keeps owner-only checks to the owner", () => {
    expect(isOwnerRole("owner")).toBe(true);
    expect(isOwnerRole("administrator")).toBe(false);
    expect(isOwnerRole("member")).toBe(false);
  });

  it("never offers owner as an assignable role", () => {
    expect(assignableWorkshopRoles).toEqual(["member", "administrator"]);
  });

  it("falls back to member for unknown values", () => {
    expect(parseWorkshopRole("administrator")).toBe("administrator");
    expect(parseWorkshopRole("superuser")).toBe("member");
    expect(parseWorkshopRole(undefined)).toBe("member");
  });

  it("keeps workshop settings panes away from administrators", () => {
    const adminIsOwner = isOwnerRole("administrator");
    expect(canAccessSettingsSection("taller", adminIsOwner)).toBe(false);
    expect(canAccessSettingsSection("pagos", adminIsOwner)).toBe(false);
    expect(canAccessSettingsSection("equipo", adminIsOwner)).toBe(false);
    expect(canAccessSettingsSection("cuenta", adminIsOwner)).toBe(true);
  });
});
