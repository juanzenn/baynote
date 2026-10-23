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
  notes?: string | null;
};

export type ClientLaborLineInput = LaborLineInput & {
  description: string;
};

/**
 * Customer-facing part line. Markup and delivery are folded into item cost —
 * never shown as their own rows.
 */
export type ClientPartLine = {
  name: string;
  brand: string | null;
  partNumber: string | null;
  notes: string | null;
  quantity: string;
  /** Marked-up cost plus delivery (no separate recargo or entrega). */
  itemCostCents: number;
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
 * Workshop upcharge and delivery are folded into each part’s item cost —
 * never shown as “recargo” or “entrega”. Totals still include both.
 */
export function buildClientQuote(
  parts: ClientPartLineInput[],
  labor: ClientLaborLineInput[],
): ClientQuote {
  const clientParts: ClientPartLine[] = parts.map((line) => {
    const itemCostCents = partLineCents(
      line.quantity,
      line.unitCostCents,
      line.markupBps,
      line.deliveryCostCents ?? 0,
    );
    return {
      name: line.name,
      brand: line.brand ?? null,
      partNumber: line.partNumber ?? null,
      notes: line.notes?.trim() ? line.notes.trim() : null,
      quantity: line.quantity,
      itemCostCents,
      lineTotalCents: itemCostCents,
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
