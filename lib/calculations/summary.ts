import { laborLineCents } from "@/lib/calculations/labor";
import { partLineCents } from "@/lib/calculations/parts";

export type PartLineInput = {
  quantity: string;
  unitCostCents: number;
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
 * Callers decide whether to display money for non-completed statuses.
 */
export function recordCostSummary(
  parts: PartLineInput[],
  labor: LaborLineInput[],
  markupBps: number,
): RecordCostSummary {
  const partsSubtotal = parts.reduce(
    (sum, line) =>
      sum + partLineCents(line.quantity, line.unitCostCents, markupBps),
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
