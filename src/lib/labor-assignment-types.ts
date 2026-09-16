export type LaborAssignmentRow = {
  id: string;
  maintenanceRecordId: string;
  laborRoleId: string | null;
  laborRoleName: string | null;
  memberUserId: string | null;
  memberDisplayName: string | null;
  workerName: string | null;
  shareBps: number;
  sortOrder: number;
};
