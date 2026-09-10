import { roundHalfUp } from "@/lib/money";
import { quantityStringToMillis } from "@/lib/calculations/quantity";

/**
 * Part line total in cents after workshop markup.
 *
 * Spec:
 *   line_cents = round_half_up(
 *     quantity × unit_cost_cents × (10_000 + markup_bps) / 10_000
 *   )
 *
 * Quantity is numeric(12,3). We scale to milli-units so:
 *   line = roundHalfUp(qtyMillis × unitCostCents × (10_000 + markupBps), 10_000 × 1000)
 */
export function partLineCents(
  quantity: string | number,
  unitCostCents: number,
  markupBps: number,
): number {
  if (
    !Number.isInteger(unitCostCents) ||
    unitCostCents < 0 ||
    !Number.isInteger(markupBps) ||
    markupBps < 0
  ) {
    throw new Error("Invalid part line inputs");
  }

  const qtyMillis =
    typeof quantity === "number"
      ? (() => {
          throw new Error("Pass quantity as a decimal string, not a float");
        })()
      : quantityStringToMillis(quantity);

  if (qtyMillis <= 0) {
    throw new Error("Quantity must be positive");
  }

  const factor = 10_000 + markupBps;
  return roundHalfUp(qtyMillis * unitCostCents * factor, 10_000 * 1000);
}
