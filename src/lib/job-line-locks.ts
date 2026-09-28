import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import {
  buildJobLineLocks,
  isDraftingAttachedUnit,
  lockStatusFromUnit,
  type JobLineLocks,
  type UnitLockInput,
} from "@/lib/job-line-lock-status";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type { JobLineLockStatus, JobLineLocks } from "@/lib/job-line-lock-status";
export { buildJobLineLocks, lockStatusFromUnit } from "@/lib/job-line-lock-status";

type UnitLockRow = UnitLockInput & { id?: string };

function liqStatusOf(row: UnitLockInput): string | null {
  const liq = row.liquidations;
  if (Array.isArray(liq)) {
    return liq[0]?.status ?? null;
  }
  return liq?.status ?? null;
}

async function loadUnitsForLine(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    partId?: string;
    laborEntryId?: string;
  },
): Promise<UnitLockRow[]> {
  let query = supabase
    .from("liquidatable_units")
    .select("id, part_id, labor_entry_id, status, liquidations(status)")
    .eq("workshop_id", args.workshopId);

  if (args.partId) {
    query = query.eq("part_id", args.partId);
  } else if (args.laborEntryId) {
    query = query.eq("labor_entry_id", args.laborEntryId);
  } else {
    return [];
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as UnitLockRow[];
}

/**
 * Block update/delete when any unit is paid or on a sent payment order.
 * Returns a Spanish error string, or null when mutable.
 */
export async function assertJobLineMutable(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    partId?: string;
    laborEntryId?: string;
  },
): Promise<string | null> {
  const rows = await loadUnitsForLine(supabase, args);
  let paid = false;
  let waiting = false;

  for (const row of rows) {
    const status = lockStatusFromUnit({
      status: row.status,
      liquidationStatus: liqStatusOf(row),
    });
    if (status === "paid") {
      paid = true;
    } else if (status === "waiting_on_payment") {
      waiting = true;
    }
  }

  if (paid) {
    return args.partId
      ? copy.parts.errors.lockedPaid
      : copy.labor.errors.lockedPaid;
  }
  if (waiting) {
    return args.partId
      ? copy.parts.errors.lockedWaiting
      : copy.labor.errors.lockedWaiting;
  }
  return null;
}

/**
 * Delete free and drafting-attached units for a line so the part/labor row
 * can be removed without violating liquidatable_units_source_xor.
 * Call only after assertJobLineMutable succeeds.
 */
export async function deleteMutableUnitsForLine(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    partId?: string;
    laborEntryId?: string;
  },
): Promise<void> {
  const rows = await loadUnitsForLine(supabase, args);
  const deletableIds: string[] = [];

  for (const row of rows) {
    if (!row.id) {
      continue;
    }
    if (row.status === "free") {
      deletableIds.push(row.id);
      continue;
    }
    if (
      isDraftingAttachedUnit({
        status: row.status,
        liquidationStatus: liqStatusOf(row),
      })
    ) {
      deletableIds.push(row.id);
    }
  }

  if (deletableIds.length === 0) {
    return;
  }

  const { error } = await supabase
    .from("liquidatable_units")
    .delete()
    .eq("workshop_id", args.workshopId)
    .in("id", deletableIds);

  if (error) {
    throw new Error(error.message);
  }
}

export async function listRecordJobLineLocks(
  recordId: string,
): Promise<JobLineLocks> {
  const empty: JobLineLocks = { parts: {}, labor: {} };
  if (!getSupabasePublicEnv()) {
    return empty;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return empty;
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return empty;
  }

  const { data, error } = await supabase
    .from("liquidatable_units")
    .select("part_id, labor_entry_id, status, liquidations(status)")
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId);

  if (error) {
    throw new Error(error.message);
  }

  return buildJobLineLocks((data ?? []) as UnitLockInput[]);
}
