import { describe, expect, it } from "vitest";

import {
  canAccessSettingsSection,
  defaultSettingsSection,
  isSettingsSectionId,
  settingsSectionsForRole,
} from "@/lib/settings-sections";

describe("settings sections", () => {
  it("validates known section ids", () => {
    expect(isSettingsSectionId("taller")).toBe(true);
    expect(isSettingsSectionId("pagos")).toBe(true);
    expect(isSettingsSectionId("equipo")).toBe(true);
    expect(isSettingsSectionId("cuenta")).toBe(true);
    expect(isSettingsSectionId("billing")).toBe(false);
  });

  it("scopes sections by ownership", () => {
    expect(settingsSectionsForRole(true)).toEqual([
      "taller",
      "pagos",
      "equipo",
      "cuenta",
    ]);
    expect(settingsSectionsForRole(false)).toEqual(["cuenta"]);
    expect(defaultSettingsSection(true)).toBe("taller");
    expect(defaultSettingsSection(false)).toBe("cuenta");
    expect(canAccessSettingsSection("equipo", false)).toBe(false);
    expect(canAccessSettingsSection("pagos", false)).toBe(false);
    expect(canAccessSettingsSection("cuenta", false)).toBe(true);
  });
});
