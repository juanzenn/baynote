import { laborLineCents } from "@/lib/calculations/labor";
import { partLineCents } from "@/lib/calculations/parts";
import type {
  LaborLineInput,
  PartLineInput,
} from "@/lib/calculations/summary";

export type ClientPartLineInput = PartLineInput & {
  name: string;
  brand?: string | null;
  partNumber?: string | null;
};

export type ClientLaborLineInput = LaborLineInput & {
  description: string;
};

/** Customer-facing part line: markup folded into item cost; delivery separate. */
export type ClientPartLine = {
  name: string;
  brand: string | null;
  partNumber: string | null;
  quantity: string;
  /** Marked-up cost for the line before delivery (no separate recargo). */
  itemCostCents: number;
  deliveryCostCents: number;
  hasDelivery: boolean;
  lineTotalCents: number;
};

export type ClientLaborLine = {
  description: string;
  durationMinutes: number;
  lineTotalCents: number;
};

export type ClientQuote = {
  parts: ClientPartLine[];
  labor: ClientLaborLine[];
  partsSubtotalCents: number;
  laborSubtotalCents: number;
  totalCents: number;
};

/**
 * Build the customer-facing quote view of a job.
 * Workshop upcharge is folded into each part’s item cost — never shown as a
 * separate “recargo” line. Delivery remains visible per part when present.
 */
export function buildClientQuote(
  parts: ClientPartLineInput[],
  labor: ClientLaborLineInput[],
): ClientQuote {
  const clientParts: ClientPartLine[] = parts.map((line) => {
    const deliveryCostCents = line.deliveryCostCents ?? 0;
    const itemCostCents = partLineCents(
      line.quantity,
      line.unitCostCents,
      line.markupBps,
    );
    return {
      name: line.name,
      brand: line.brand ?? null,
      partNumber: line.partNumber ?? null,
      quantity: line.quantity,
      itemCostCents,
      deliveryCostCents,
      hasDelivery: deliveryCostCents > 0,
      lineTotalCents: itemCostCents + deliveryCostCents,
    };
  });

  const clientLabor: ClientLaborLine[] = labor.map((line) => ({
    description: line.description,
    durationMinutes: line.durationMinutes,
    lineTotalCents: laborLineCents(line.durationMinutes, line.hourlyRateCents),
  }));

  const partsSubtotalCents = clientParts.reduce(
    (sum, line) => sum + line.lineTotalCents,
    0,
  );
  const laborSubtotalCents = clientLabor.reduce(
    (sum, line) => sum + line.lineTotalCents,
    0,
  );

  return {
    parts: clientParts,
    labor: clientLabor,
    partsSubtotalCents,
    laborSubtotalCents,
    totalCents: partsSubtotalCents + laborSubtotalCents,
  };
}
