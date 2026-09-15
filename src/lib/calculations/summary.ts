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
  const partsSubtotal = parts.reduce(
    (sum, line) =>
      sum +
      partLineCents(
        line.quantity,
        line.unitCostCents,
        line.markupBps,
        line.deliveryCostCents ?? 0,
      ),
    0,
  );
  const laborSubtotal = labor.reduce(
    (sum, line) =>
      sum + laborLineCents(line.durationMinutes, line.hourlyRateCents),
    0,
  );
  return {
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
