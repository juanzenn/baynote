/**
 * Member job-hub labor visibility: only lines the member is assigned to.
 * Pure helper for page wiring + unit tests (not RLS).
 */

export type LaborEntryIdRow = {
  id: string;
};

export type AssignmentMemberRef = {
  laborEntryId: string;
  memberUserId: string | null;
};

/** Labor entries where `memberUserId` has at least one assignment. */
export function filterLaborAssignedToMember<T extends LaborEntryIdRow>(
  entries: T[],
  assignments: AssignmentMemberRef[],
  memberUserId: string,
): T[] {
  const assignedIds = new Set<string>();
  for (const row of assignments) {
    if (row.memberUserId === memberUserId) {
      assignedIds.add(row.laborEntryId);
    }
  }
  return entries.filter((entry) => assignedIds.has(entry.id));
}
