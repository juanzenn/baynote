import type { CajaMovementDirection } from "@/lib/economics-types";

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
