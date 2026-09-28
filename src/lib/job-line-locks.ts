import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import {
  buildJobLineLocks,
  isDraftingAttachedUnit,
  type JobLineLocks,
  type UnitLockInput,
} from "@/lib/job-line-lock-status";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

export type { JobLineLockStatus, JobLineLocks } from "@/lib/job-line-lock-status";
export { buildJobLineLocks, lockStatusFromUnit } from "@/lib/job-line-lock-status";

type UnitLockRow = UnitLockInput & { id?: string };

type LineArgs = {
  workshopId: string;
  partId?: string;
  laborEntryId?: string;
};

async function loadUnitsForLine(
  supabase: SupabaseClient,
  args: LineArgs,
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

function lockedCopy(
  args: LineArgs,
  status: "paid" | "waiting_on_payment",
): string {
  if (status === "paid") {
    return args.partId
      ? copy.parts.errors.lockedPaid
      : copy.labor.errors.lockedPaid;
  }
  return args.partId
    ? copy.parts.errors.lockedWaiting
    : copy.labor.errors.lockedWaiting;
}

export async function assertJobLineMutable(
  supabase: SupabaseClient,
  args: LineArgs,
): Promise<string | null> {
  const locks = buildJobLineLocks(await loadUnitsForLine(supabase, args));
  const status = args.partId
    ? locks.parts[args.partId]
    : args.laborEntryId
      ? locks.labor[args.laborEntryId]
      : undefined;
  if (!status) {
    return null;
  }
  return lockedCopy(args, status);
}

export async function deleteMutableUnitsForLine(
  supabase: SupabaseClient,
  args: LineArgs,
): Promise<void> {
  const deletableIds = (await loadUnitsForLine(supabase, args))
    .filter(
      (row): row is UnitLockRow & { id: string } =>
        Boolean(row.id) &&
        (row.status === "free" || isDraftingAttachedUnit(row)),
    )
    .map((row) => row.id);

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
