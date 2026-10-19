/** Settings section ids under `/ajustes/[section]`. */

export const settingsSectionIds = [
  "taller",
  "pagos",
  "equipo",
  "cuenta",
] as const;

export type SettingsSectionId = (typeof settingsSectionIds)[number];

export function isSettingsSectionId(value: string): value is SettingsSectionId {
  return (settingsSectionIds as readonly string[]).includes(value);
}

/** Owner-only panes (ADR 0005); administrators and members only see `cuenta`. */
export function settingsSectionsForRole(isOwner: boolean): SettingsSectionId[] {
  return isOwner ? [...settingsSectionIds] : ["cuenta"];
}

export function defaultSettingsSection(isOwner: boolean): SettingsSectionId {
  return isOwner ? "taller" : "cuenta";
}

export function canAccessSettingsSection(
  section: SettingsSectionId,
  isOwner: boolean,
): boolean {
  return settingsSectionsForRole(isOwner).includes(section);
}
