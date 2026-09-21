import { partLineCents } from "@/lib/calculations/parts";

export type PartSublineCents = {
  /** qty × unit cost before markup (no delivery). */
  baseCents: number;
  /** Marked-up total − base (workshop recargo). */
  markupCents: number;
  /** Flat delivery for the line. */
  deliveryCents: number;
};

/**
 * Split a part line into liquidatable sub-line amounts (whole cents only).
 *
 * Matches {@link recordCostSummary} / {@link partLineCents} rounding.
 */
export function partSublineCents(
  quantity: string,
  unitCostCents: number,
  markupBps: number,
  deliveryCostCents = 0,
): PartSublineCents {
  const baseCents = partLineCents(quantity, unitCostCents, 0);
  const markedUp = partLineCents(quantity, unitCostCents, markupBps);
  return {
    baseCents,
    markupCents: markedUp - baseCents,
    deliveryCents: deliveryCostCents,
  };
}
