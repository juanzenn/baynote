import type {
  CajaMovementDirection,
  LiquidatableKind,
} from "@/lib/economics-types";

/** Pure balance: credits − debits (integer cents). */
export function cajaBalanceCents(
  movements: ReadonlyArray<{
    direction: CajaMovementDirection;
    amountCents: number;
  }>,
): number {
  let balance = 0;
  for (const row of movements) {
    if (row.direction === "credit") {
      balance += row.amountCents;
    } else {
      balance -= row.amountCents;
    }
  }
  return balance;
}

/**
 * Caja credit for a completed liquidación excludes `part_base` (shop recovery
 * history only — ADR 0009). Sum of non-base liquidated unit amounts.
 */
export function cajaCreditCentsFromUnits(
  units: ReadonlyArray<{ kind: LiquidatableKind; amountCents: number }>,
): number {
  let total = 0;
  for (const unit of units) {
    if (unit.kind === "part_base") continue;
    if (unit.amountCents > 0) total += unit.amountCents;
  }
  return total;
}

/** Parse 1-based `?page=` into a positive integer (default 1). */
export function parseCajaPage(raw: string | undefined | null): number {
  const n = Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(n) || n < 1) {
    return 1;
  }
  return n;
}

/** Clamp page into `[1, totalPages]` (totalPages at least 1). */
export function clampCajaPage(page: number, totalCount: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safe = Math.min(Math.max(1, page), totalPages);
  return { page: safe, totalPages };
}
