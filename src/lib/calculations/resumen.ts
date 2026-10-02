import type { PayableOweKind } from "@/lib/economics-types";

export type ResumenKindTotals = {
  partBaseCents: number;
  partMarkupCents: number;
  partDeliveryCents: number;
  laborCents: number;
};

/**
 * Sum owe / shop lines by kind (integer cents).
 * `part_base` is shop recovery history — not Caja cash and not a payable.
 */
export function resumenKindTotals(
  lines: ReadonlyArray<{ kind: PayableOweKind; amountCents: number }>,
): ResumenKindTotals {
  const totals: ResumenKindTotals = {
    partBaseCents: 0,
    partMarkupCents: 0,
    partDeliveryCents: 0,
    laborCents: 0,
  };

  for (const line of lines) {
    if (line.amountCents <= 0) continue;
    switch (line.kind) {
      case "part_base":
        totals.partBaseCents += line.amountCents;
        break;
      case "part_markup":
        totals.partMarkupCents += line.amountCents;
        break;
      case "part_delivery":
        totals.partDeliveryCents += line.amountCents;
        break;
      case "labor":
        totals.laborCents += line.amountCents;
        break;
    }
  }

  return totals;
}

/** Local calendar month start (workshop wall-clock). */
export function startOfLocalMonth(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

export function isOnOrAfter(iso: string | null | undefined, start: Date) {
  if (!iso) return false;
  return new Date(iso).getTime() >= start.getTime();
}

/** Sum liquidation credits created this month. */
export function monthIncomeCents(
  movements: ReadonlyArray<{
    kind: string;
    direction: string;
    amountCents: number;
    createdAt: string;
  }>,
  monthStart: Date = startOfLocalMonth(),
): number {
  let sum = 0;
  for (const row of movements) {
    if (row.kind !== "liquidation_credit" || row.direction !== "credit") {
      continue;
    }
    if (row.amountCents <= 0 || !isOnOrAfter(row.createdAt, monthStart)) {
      continue;
    }
    sum += row.amountCents;
  }
  return sum;
}

/** Unpaid owed totals by assignee (free lines counted separately). */
export function unpaidOwedCents(
  lines: ReadonlyArray<{
    amountCents: number;
    status: string;
    assigneeKind: string | null;
  }>,
): {
  unpaidMembersCents: number;
  unpaidProvidersCents: number;
  unpaidFreeCents: number;
} {
  let unpaidMembersCents = 0;
  let unpaidProvidersCents = 0;
  let unpaidFreeCents = 0;
  for (const row of lines) {
    if (row.amountCents <= 0) continue;
    if (row.status === "free") {
      unpaidFreeCents += row.amountCents;
    } else if (row.status === "assigned") {
      if (row.assigneeKind === "member") unpaidMembersCents += row.amountCents;
      else if (row.assigneeKind === "provider") {
        unpaidProvidersCents += row.amountCents;
      }
    }
  }
  return { unpaidMembersCents, unpaidProvidersCents, unpaidFreeCents };
}

/** Member earnings this month + unpaid owed. */
export function memberMonthSummaryCents(
  lines: ReadonlyArray<{
    amountCents: number;
    status: string;
    createdAt: string;
    paidAt: string | null;
  }>,
  monthStart: Date = startOfLocalMonth(),
): { monthEarnedCents: number; unpaidCents: number } {
  let monthEarnedCents = 0;
  let unpaidCents = 0;
  for (const line of lines) {
    if (line.amountCents <= 0) continue;
    if (line.status === "assigned") {
      unpaidCents += line.amountCents;
      if (isOnOrAfter(line.createdAt, monthStart)) {
        monthEarnedCents += line.amountCents;
      }
    } else if (line.status === "paid") {
      const stamp = line.paidAt ?? line.createdAt;
      if (isOnOrAfter(stamp, monthStart)) {
        monthEarnedCents += line.amountCents;
      }
    }
  }
  return { monthEarnedCents, unpaidCents };
}

/** Sum member self earnings (assigned + paid lines for one member). */
export function memberEarningsCents(
  lines: ReadonlyArray<{ amountCents: number; status: string }>,
): { unpaidCents: number; paidCents: number } {
  let unpaidCents = 0;
  let paidCents = 0;
  for (const line of lines) {
    if (line.amountCents <= 0) continue;
    if (line.status === "assigned") unpaidCents += line.amountCents;
    else if (line.status === "paid") paidCents += line.amountCents;
  }
  return { unpaidCents, paidCents };
}
