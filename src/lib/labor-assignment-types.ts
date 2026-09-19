export type LaborAssignmentRow = {
  id: string;
  maintenanceRecordId: string;
  laborEntryId: string;
  laborRoleId: string | null;
  laborRoleName: string | null;
  memberUserId: string | null;
  memberDisplayName: string | null;
  workerName: string | null;
  shareBps: number;
  sortOrder: number;
};

/** Group assignments by labor entry for per-line UI. */
export function groupAssignmentsByLaborEntry(
  assignments: LaborAssignmentRow[],
): Map<string, LaborAssignmentRow[]> {
  const map = new Map<string, LaborAssignmentRow[]>();
  for (const row of assignments) {
    const list = map.get(row.laborEntryId);
    if (list) {
      list.push(row);
    } else {
      map.set(row.laborEntryId, [row]);
    }
  }
  return map;
}
