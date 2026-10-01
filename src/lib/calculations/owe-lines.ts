import { laborShareCents } from "@/lib/calculations/labor-share";
import type { LiquidatableKind } from "@/lib/economics-types";

/** Liquidated unit shape needed to draft owe lines. */
export type LiquidatedUnitForOwe = {
  id: string;
  liquidationId: string;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  laborEntryId: string | null;
};

export type LaborAssignmentForOwe = {
  id: string;
  laborEntryId: string;
  memberUserId: string | null;
  workerName: string | null;
  shareBps: number;
};

export type PayableOweKindDraft =
  | "labor"
  | "part_markup"
  | "part_delivery"
  | "part_base";

/**
 * Draft row before insert.
 * - Labor with a member starts assigned; named-worker labor starts free.
 * - Markup/delivery start free.
 * - part_base starts as non-assignable shop recovery.
 */
export type PayableOweLineDraft = {
  liquidatableUnitId: string;
  liquidationId: string;
  laborAssignmentId: string | null;
  kind: PayableOweKindDraft;
  label: string;
  amountCents: number;
  status: "free" | "assigned" | "shop";
  assigneeKind: "member" | null;
  memberUserId: string | null;
  workerNameSnapshot: string | null;
};

/**
 * Build payable/shop line drafts from liquidated units + labor assignments.
 *
 * - `labor`: one line per assignment with amount = laborShareCents(unit, share_bps).
 *   Member assignments start assigned; named workers start free.
 * - `part_markup` / `part_delivery`: one free line for the full unit amount.
 * - `part_base`: one shop-recovery line (never assignable / never person-paid).
 * - Zero-cent shares are skipped (constraint: amount > 0).
 */
export function buildOweLineDrafts(
  units: LiquidatedUnitForOwe[],
  assignments: LaborAssignmentForOwe[],
): PayableOweLineDraft[] {
  const byEntry = new Map<string, LaborAssignmentForOwe[]>();
  for (const row of assignments) {
    const list = byEntry.get(row.laborEntryId) ?? [];
    list.push(row);
    byEntry.set(row.laborEntryId, list);
  }

  const drafts: PayableOweLineDraft[] = [];

  for (const unit of units) {
    if (unit.amountCents <= 0) continue;

    if (unit.kind === "part_base") {
      drafts.push({
        liquidatableUnitId: unit.id,
        liquidationId: unit.liquidationId,
        laborAssignmentId: null,
        kind: "part_base",
        label: unit.label,
        amountCents: unit.amountCents,
        status: "shop",
        assigneeKind: null,
        memberUserId: null,
        workerNameSnapshot: null,
      });
      continue;
    }

    if (unit.kind === "part_markup" || unit.kind === "part_delivery") {
      drafts.push({
        liquidatableUnitId: unit.id,
        liquidationId: unit.liquidationId,
        laborAssignmentId: null,
        kind: unit.kind,
        label: unit.label,
        amountCents: unit.amountCents,
        status: "free",
        assigneeKind: null,
        memberUserId: null,
        workerNameSnapshot: null,
      });
      continue;
    }

    if (unit.kind !== "labor" || !unit.laborEntryId) {
      continue;
    }

    const entryAssignments = byEntry.get(unit.laborEntryId) ?? [];
    for (const assignment of entryAssignments) {
      let amountCents: number;
      try {
        amountCents = laborShareCents(unit.amountCents, assignment.shareBps);
      } catch {
        continue;
      }
      if (amountCents <= 0) continue;

      const workerName = assignment.workerName?.trim() || null;
      const memberUserId = assignment.memberUserId;
      const assignedToMember = memberUserId != null;

      drafts.push({
        liquidatableUnitId: unit.id,
        liquidationId: unit.liquidationId,
        laborAssignmentId: assignment.id,
        kind: "labor",
        label: assignedToMember
          ? unit.label
          : workerName
            ? `${unit.label} · ${workerName}`
            : unit.label,
        amountCents,
        status: assignedToMember ? "assigned" : "free",
        assigneeKind: assignedToMember ? "member" : null,
        memberUserId: assignedToMember ? memberUserId : null,
        workerNameSnapshot: assignedToMember ? null : workerName,
      });
    }
  }

  return drafts;
}

/** Sum of draft amounts (for tests / summaries). */
export function sumOweDraftCents(drafts: PayableOweLineDraft[]): number {
  return drafts.reduce((sum, row) => sum + row.amountCents, 0);
}
