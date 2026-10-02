import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  buildOweLineDrafts,
  type LaborAssignmentForOwe,
  type LiquidatedUnitForOwe,
} from "@/lib/calculations/owe-lines";
import { copy } from "@/lib/copy";
import type { LiquidatableKind } from "@/lib/economics-types";

type UnitDbRow = {
  id: string;
  liquidation_id: string | null;
  kind: LiquidatableKind;
  label: string;
  amount_cents: number;
  labor_entry_id: string | null;
  status: string;
};

type AssignmentDbRow = {
  id: string;
  labor_entry_id: string;
  member_user_id: string | null;
  worker_name: string | null;
  share_bps: number;
};

/**
 * Create payable owe lines for liquidated units of a completed liquidación.
 * Idempotent: unique indexes skip already-created part/labor rows (23505).
 */
export async function createOweLinesForLiquidation(
  supabase: SupabaseClient,
  params: {
    workshopId: string;
    createdBy: string;
    liquidationId: string;
    /** When set, only these liquidated unit ids (confirm may pay a subset). */
    unitIds?: string[];
  },
): Promise<{ error?: string; inserted?: number }> {
  let unitsQuery = supabase
    .from("liquidatable_units")
    .select(
      "id, liquidation_id, kind, label, amount_cents, labor_entry_id, status",
    )
    .eq("workshop_id", params.workshopId)
    .eq("liquidation_id", params.liquidationId)
    .eq("status", "liquidated");

  if (params.unitIds && params.unitIds.length > 0) {
    unitsQuery = unitsQuery.in("id", params.unitIds);
  }

  const { data: unitRows, error: unitsError } = await unitsQuery;

  if (unitsError) {
    return { error: copy.oweLines.errors.create };
  }

  const units: LiquidatedUnitForOwe[] = ((unitRows ?? []) as UnitDbRow[])
    .filter((row) => row.liquidation_id === params.liquidationId)
    .map((row) => ({
      id: row.id,
      liquidationId: params.liquidationId,
      kind: row.kind,
      label: row.label,
      amountCents: row.amount_cents,
      laborEntryId: row.labor_entry_id,
    }));

  if (units.length === 0) {
    return { inserted: 0 };
  }

  const laborEntryIds = [
    ...new Set(
      units
        .filter((u) => u.kind === "labor" && u.laborEntryId)
        .map((u) => u.laborEntryId as string),
    ),
  ];

  let assignments: LaborAssignmentForOwe[] = [];
  if (laborEntryIds.length > 0) {
    const { data: assignmentRows, error: assignmentError } = await supabase
      .from("labor_assignments")
      .select("id, labor_entry_id, member_user_id, worker_name, share_bps")
      .eq("workshop_id", params.workshopId)
      .in("labor_entry_id", laborEntryIds);

    if (assignmentError) {
      return { error: copy.oweLines.errors.create };
    }

    assignments = ((assignmentRows ?? []) as AssignmentDbRow[]).map((row) => ({
      id: row.id,
      laborEntryId: row.labor_entry_id,
      memberUserId: row.member_user_id,
      workerName: row.worker_name,
      shareBps: row.share_bps,
    }));
  }

  const drafts = buildOweLineDrafts(units, assignments);
  if (drafts.length === 0) {
    return { inserted: 0 };
  }

  let insertedCount = 0;
  for (const draft of drafts) {
    const { error } = await supabase.from("payable_owe_lines").insert({
      workshop_id: params.workshopId,
      created_by: params.createdBy,
      liquidatable_unit_id: draft.liquidatableUnitId,
      liquidation_id: draft.liquidationId,
      labor_assignment_id: draft.laborAssignmentId,
      kind: draft.kind,
      label: draft.label,
      amount_cents: draft.amountCents,
      status: draft.status,
      assignee_kind: draft.assigneeKind,
      member_user_id: draft.memberUserId,
      provider_id: null,
      worker_name_snapshot: draft.workerNameSnapshot,
    });

    if (!error) {
      insertedCount += 1;
      continue;
    }
    if (error.code === "23505") {
      continue;
    }
    console.error("[owe-lines] insert failed:", error.message, error.code);
    return { error: copy.oweLines.errors.create };
  }

  return { inserted: insertedCount };
}
