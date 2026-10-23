import type { ClientQuote } from "@/lib/calculations/client-quote";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export type QuotePdfPartLine = {
  name: string;
  brand: string | null;
  notes: string | null;
  quantity: string;
  itemCostCents: number;
  lineTotalCents: number;
};

export type QuotePdfLaborLine = {
  description: string;
  lineTotalCents: number;
};

export type QuotePdfModel = {
  workshopName: string;
  jobTitle: string;
  vehicleLabel: string | null;
  customerName: string | null;
  /** Display date (dd/mm/yyyy). */
  dateLabel: string;
  /** Already localized, e.g. "12.345 km". */
  kmLabel: string;
  description: string;
  ownerNotes: string | null;
  parts: QuotePdfPartLine[];
  labor: QuotePdfLaborLine[];
  partsSubtotalCents: number;
  laborSubtotalCents: number;
  totalCents: number;
};

export type BuildQuotePdfInput = {
  workshopName: string;
  jobTitle: string;
  vehicleLabel?: string | null;
  customerName?: string | null;
  /** ISO date (yyyy-mm-dd…) from the maintenance record. */
  date: string;
  km: number;
  description: string;
  ownerNotes?: string | null;
  quote: ClientQuote;
};

export function buildQuotePdfModel(input: BuildQuotePdfInput): QuotePdfModel {
  return {
    workshopName: input.workshopName.trim() || "—",
    jobTitle: input.jobTitle.trim() || "—",
    vehicleLabel: input.vehicleLabel?.trim() || null,
    customerName: input.customerName?.trim() || null,
    dateLabel: formatDateDisplay(input.date),
    kmLabel: `${input.km.toLocaleString("es-VE")} km`,
    description: input.description,
    ownerNotes: input.ownerNotes?.trim() || null,
    parts: input.quote.parts.map((part) => ({
      name: part.name,
      brand: part.brand,
      notes: part.notes,
      quantity: part.quantity,
      itemCostCents: part.itemCostCents,
      lineTotalCents: part.lineTotalCents,
    })),
    labor: input.quote.labor.map((entry) => ({
      description: entry.description,
      lineTotalCents: entry.lineTotalCents,
    })),
    partsSubtotalCents: input.quote.partsSubtotalCents,
    laborSubtotalCents: input.quote.laborSubtotalCents,
    totalCents: input.quote.totalCents,
  };
}

export function quotePdfFilename(
  model: Pick<QuotePdfModel, "jobTitle" | "customerName" | "dateLabel">,
): string {
  const source = model.customerName?.trim() || model.jobTitle;
  const slug = source
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const datePart = model.dateLabel.replace(/\//g, "-");
  const base = slug ? `cotizacion-${slug}-${datePart}` : `cotizacion-${datePart}`;
  return `${base}.pdf`;
}
