/** Workshop membership roles (ADR 0005). Safe for client and server. */

export const workshopRoles = ["owner", "administrator", "member"] as const;

export type WorkshopRole = (typeof workshopRoles)[number];

/** Roles the owner can assign from Equipo; `owner` is never assignable. */
export const assignableWorkshopRoles = ["member", "administrator"] as const;

export type AssignableWorkshopRole = (typeof assignableWorkshopRoles)[number];

export function isOwnerRole(role: WorkshopRole | null | undefined): boolean {
  return role === "owner";
}

/** Owner or administrator: Finanzas and job labor money. */
export function isManagerRole(role: WorkshopRole | null | undefined): boolean {
  return role === "owner" || role === "administrator";
}

export function parseWorkshopRole(value: unknown): WorkshopRole {
  return (workshopRoles as readonly unknown[]).includes(value)
    ? (value as WorkshopRole)
    : "member";
}
