import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import { ClientQuoteSummary } from "@/components/client-quote-summary";
import { PrintQuoteActions } from "@/components/print-quote-actions";
import { buildClientQuote } from "@/lib/calculations/client-quote";
import { buildQuotePdfModel } from "@/lib/calculations/quote-pdf";
import { copy } from "@/lib/copy";
import { listRecordLabor } from "@/lib/labor";
import { getMaintenanceRecord } from "@/lib/maintenance";
import { listRecordParts } from "@/lib/parts";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";
import { formatDateDisplay } from "@/lib/validations/maintenance";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getMaintenanceRecord(id);
  return {
    title: record
      ? `${copy.quotePdf.documentTitle} · ${record.title}`
      : copy.quotePdf.documentTitle,
  };
}

export default async function TrabajoQuotePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  const { id } = await params;
  const { print } = await searchParams;
  const autoPrint = print === "1";
  const record = await getMaintenanceRecord(id);

  if (!record) {
    notFound();
  }

  const [parts, labor, profile] = await Promise.all([
    listRecordParts(record.id),
    listRecordLabor(record.id),
    getWorkshopProfile(),
  ]);

  const quote = buildClientQuote(
    parts.map((part) => ({
      name: part.name,
      brand: part.brand,
      partNumber: part.partNumber,
      notes: part.notes,
      quantity: part.quantity,
      unitCostCents: part.unitCostCents,
      markupBps: part.markupBps,
      deliveryCostCents: part.deliveryCostCents,
    })),
    labor.map((entry) => ({
      description: entry.description,
      durationMinutes: entry.durationMinutes,
      hourlyRateCents: entry.hourlyRateCents,
    })),
  );

  const workshopName = workshopDisplayName(profile);
  const quoteModel = buildQuotePdfModel({
    workshopName,
    jobTitle: record.title,
    vehicleLabel: record.vehicleLabel,
    customerName: record.customerName,
    date: record.date,
    km: record.km,
    description: record.description,
    quote,
  });

  return (
    <div className="page-frame quote-print-root">
      <PrintQuoteActions
        recordId={record.id}
        quoteModel={quoteModel}
        autoPrint={autoPrint}
      />

      <article className="mx-auto grid w-full max-w-2xl gap-6">
        <header className="grid gap-2 border-b border-border pb-4">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            {workshopName}
          </p>
          <p className="text-sm text-muted-foreground">
            {copy.quotePdf.documentTitle}
          </p>
          <h1 className="font-display text-3xl tracking-[0.04em]">
            {record.title}
          </h1>
          {record.vehicleLabel ? (
            <p className="text-muted-foreground">{record.vehicleLabel}</p>
          ) : null}
          {record.customerName ? (
            <p className="text-sm text-muted-foreground">{record.customerName}</p>
          ) : null}
        </header>

        <section className="grid gap-3 text-sm">
          <DetailRow
            label={copy.maintenance.date}
            value={formatDateDisplay(record.date)}
          />
          <DetailRow
            label={copy.maintenance.km}
            value={
              <span className="numeric">
                {record.km.toLocaleString("es-VE")} km
              </span>
            }
          />
          <div className="grid gap-1">
            <p className="text-muted-foreground">
              {copy.maintenance.description}
            </p>
            <p className="whitespace-pre-wrap">{record.description}</p>
          </div>
        </section>

        <ClientQuoteSummary quote={quote} />
      </article>
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  if (value == null || value === "") {
    return null;
  }

  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <p className="text-muted-foreground">{label}</p>
      <div>{value}</div>
    </div>
  );
}
