import { laborLineCents } from "@/lib/calculations/labor";
import { roundHalfUp } from "@/lib/money";

/**
 * Labor share amount in cents from a job labor subtotal and share bps.
 *
 * Spec: amount_cents = round_half_up(labor_total_cents × share_bps / 10000)
 * Example: $100.00 labor × 35% (3500 bps) = $35.00
 */
export function laborShareCents(
  laborTotalCents: number,
  shareBps: number,
): number {
  if (
    !Number.isInteger(laborTotalCents) ||
    laborTotalCents < 0 ||
    !Number.isInteger(shareBps) ||
    shareBps <= 0 ||
    shareBps > 10_000
  ) {
    throw new Error("Invalid labor share inputs");
  }

  return roundHalfUp(laborTotalCents * shareBps, 10_000);
}

export type LaborLineForShare = {
  id: string;
  durationMinutes: number;
  hourlyRateCents: number;
};

export type AssignmentForShare = {
  laborEntryId: string;
  memberUserId: string | null;
  shareBps: number;
};

function lineCentsById(labor: LaborLineForShare[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const line of labor) {
    map.set(
      line.id,
      laborLineCents(line.durationMinutes, line.hourlyRateCents),
    );
  }
  return map;
}

/** Sum of one member's assignment amounts across a job's labor lines. */
export function memberLaborCommissionCents(
  labor: LaborLineForShare[],
  assignments: AssignmentForShare[],
  memberUserId: string,
): number {
  let total = 0;
  for (const cents of memberLaborShareCentsByEntry(
    labor,
    assignments,
    memberUserId,
  ).values()) {
    total += cents;
  }
  return total;
}

/**
 * Per labor-entry commission for one member (sums multiple assignments on
 * the same line). Entries with no share for that member are omitted.
 */
export function memberLaborShareCentsByEntry(
  labor: LaborLineForShare[],
  assignments: AssignmentForShare[],
  memberUserId: string,
): Map<string, number> {
  const centsByEntry = lineCentsById(labor);
  const shares = new Map<string, number>();
  for (const row of assignments) {
    if (row.memberUserId !== memberUserId) continue;
    const lineCents = centsByEntry.get(row.laborEntryId);
    if (lineCents == null) continue;
    const share = laborShareCents(lineCents, row.shareBps);
    shares.set(row.laborEntryId, (shares.get(row.laborEntryId) ?? 0) + share);
  }
  return shares;
}

/**
 * Shop excess: labor subtotal minus all assigned share amounts.
 * Owners keep the remainder after member commissions (may be ≤ 0 if over-assigned).
 */
export function laborExcessCents(
  labor: LaborLineForShare[],
  assignments: AssignmentForShare[],
): number {
  const centsByEntry = lineCentsById(labor);
  let laborSubtotal = 0;
  for (const cents of centsByEntry.values()) {
    laborSubtotal += cents;
  }
  let assigned = 0;
  for (const row of assignments) {
    const lineCents = centsByEntry.get(row.laborEntryId);
    if (lineCents == null) continue;
    assigned += laborShareCents(lineCents, row.shareBps);
  }
  return laborSubtotal - assigned;
}
