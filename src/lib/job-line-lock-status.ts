/** UI / guard lock for a job line (part or labor). */
export type JobLineLockStatus = "paid" | "waiting_on_payment";

export type JobLineLocks = {
  parts: Record<string, JobLineLockStatus>;
  labor: Record<string, JobLineLockStatus>;
};

export type UnitLockInput = {
  part_id: string | null;
  labor_entry_id: string | null;
  status: string;
  liquidations:
    | { status: string }
    | { status: string }[]
    | null;
};

function liqStatusOf(row: UnitLockInput): string | null {
  const liq = row.liquidations;
  if (Array.isArray(liq)) {
    return liq[0]?.status ?? null;
  }
  return liq?.status ?? null;
}

/**
 * Derive lock status from one unit. Paid wins for the caller when merging.
 * Returns null when the unit does not lock the job line.
 */
export function lockStatusFromUnit(row: {
  status: string;
  liquidationStatus: string | null;
}): JobLineLockStatus | null {
  if (row.status === "liquidated") {
    return "paid";
  }
  if (row.status !== "attached") {
    return null;
  }
  if (
    row.liquidationStatus === "waiting_on_payment" ||
    row.liquidationStatus === "in_review"
  ) {
    return "waiting_on_payment";
  }
  return null;
}

function mergeLock(
  current: JobLineLockStatus | undefined,
  next: JobLineLockStatus,
): JobLineLockStatus {
  if (current === "paid" || next === "paid") {
    return "paid";
  }
  return "waiting_on_payment";
}

export function buildJobLineLocks(rows: UnitLockInput[]): JobLineLocks {
  const parts: Record<string, JobLineLockStatus> = {};
  const labor: Record<string, JobLineLockStatus> = {};

  for (const row of rows) {
    const status = lockStatusFromUnit({
      status: row.status,
      liquidationStatus: liqStatusOf(row),
    });
    if (!status) {
      continue;
    }
    if (row.part_id) {
      parts[row.part_id] = mergeLock(parts[row.part_id], status);
    }
    if (row.labor_entry_id) {
      labor[row.labor_entry_id] = mergeLock(labor[row.labor_entry_id], status);
    }
  }

  return { parts, labor };
}

export function isDraftingAttachedUnit(row: {
  status: string;
  liquidationStatus: string | null;
}): boolean {
  if (row.status !== "attached") {
    return false;
  }
  return (
    row.liquidationStatus === "in_progress" || row.liquidationStatus == null
  );
}
