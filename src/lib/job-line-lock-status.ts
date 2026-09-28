export type JobLineLockStatus = "paid" | "waiting_on_payment";

export type JobLineLocks = {
  parts: Record<string, JobLineLockStatus>;
  labor: Record<string, JobLineLockStatus>;
};

export type UnitLockInput = {
  part_id: string | null;
  labor_entry_id: string | null;
  status: string;
  liquidations: { status: string } | { status: string }[] | null;
};

export function liquidationStatusOf(
  liquidations: UnitLockInput["liquidations"] | undefined,
): string | null {
  if (!liquidations) {
    return null;
  }
  return Array.isArray(liquidations)
    ? (liquidations[0]?.status ?? null)
    : (liquidations.status ?? null);
}

export function lockStatusFromUnit(row: {
  status: string;
  liquidationStatus?: string | null;
  liquidations?: UnitLockInput["liquidations"];
}): JobLineLockStatus | null {
  if (row.status === "liquidated") {
    return "paid";
  }
  if (row.status !== "attached") {
    return null;
  }
  const liq =
    row.liquidationStatus ?? liquidationStatusOf(row.liquidations);
  if (liq === "waiting_on_payment" || liq === "in_review") {
    return "waiting_on_payment";
  }
  return null;
}

function mergeLock(
  current: JobLineLockStatus | undefined,
  next: JobLineLockStatus,
): JobLineLockStatus {
  return current === "paid" || next === "paid" ? "paid" : "waiting_on_payment";
}

export function buildJobLineLocks(rows: UnitLockInput[]): JobLineLocks {
  const parts: Record<string, JobLineLockStatus> = {};
  const labor: Record<string, JobLineLockStatus> = {};

  for (const row of rows) {
    const status = lockStatusFromUnit(row);
    if (!status) {
      continue;
    }
    if (row.part_id) {
      parts[row.part_id] = mergeLock(parts[row.part_id], status);
    }
    if (row.labor_entry_id) {
      labor[row.labor_entry_id] = mergeLock(
        labor[row.labor_entry_id],
        status,
      );
    }
  }

  return { parts, labor };
}

export function isDraftingAttachedUnit(row: {
  status: string;
  liquidationStatus?: string | null;
  liquidations?: UnitLockInput["liquidations"];
}): boolean {
  if (row.status !== "attached") {
    return false;
  }
  const liq =
    row.liquidationStatus ?? liquidationStatusOf(row.liquidations);
  return liq === "in_progress" || liq == null;
}
