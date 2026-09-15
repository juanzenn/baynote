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
