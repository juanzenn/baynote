import { laborLineCents } from "@/lib/calculations/labor";
import { partLineCents } from "@/lib/calculations/parts";

export type PartLineInput = {
  quantity: string;
  unitCostCents: number;
  /** Per-line markup in basis points (stored on the part row). */
  markupBps: number;
  /** Flat delivery cost for the line in cents. */
  deliveryCostCents?: number;
};

export type LaborLineInput = {
  durationMinutes: number;
  hourlyRateCents: number;
};

export type RecordCostSummary = {
  /** Sum of qty × unit cost before workshop markup (no delivery). */
  partsBase: number;
  /** Workshop upcharge / recargo (marked-up parts − base). */
  partsMarkup: number;
  /** Sum of per-line delivery costs. */
  partsDelivery: number;
  /**
   * Customer-facing parts total: base + markup + delivery.
   * Kept for callers that only need one parts figure.
   */
  partsSubtotal: number;
  laborSubtotal: number;
  total: number;
};

/**
 * Derived job cost. Totals are never stored.
 * Parts use each line's own markup + delivery (not the live profile markup).
 * Callers decide whether to display money for non-completed statuses.
 */
export function recordCostSummary(
  parts: PartLineInput[],
  labor: LaborLineInput[],
): RecordCostSummary {
  let partsBase = 0;
  let partsMarkedUp = 0;
  let partsDelivery = 0;

  for (const line of parts) {
    const delivery = line.deliveryCostCents ?? 0;
    const base = partLineCents(line.quantity, line.unitCostCents, 0);
    const markedUp = partLineCents(
      line.quantity,
      line.unitCostCents,
      line.markupBps,
    );
    partsBase += base;
    partsMarkedUp += markedUp;
    partsDelivery += delivery;
  }

  const partsMarkup = partsMarkedUp - partsBase;
  const partsSubtotal = partsMarkedUp + partsDelivery;
  const laborSubtotal = labor.reduce(
    (sum, line) =>
      sum + laborLineCents(line.durationMinutes, line.hourlyRateCents),
    0,
  );
  return {
    partsBase,
    partsMarkup,
    partsDelivery,
    partsSubtotal,
    laborSubtotal,
    total: partsSubtotal + laborSubtotal,
  };
}

/** Display helper: non-completed jobs show an em dash, not $0.00. */
export function formatRecordMoneyDisplay(
  status: string,
  totalCents: number,
  formatUsd: (cents: number) => string,
): string {
  if (status !== "completed") {
    return "—";
  }
  return formatUsd(totalCents);
}
