import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import { ClientQuoteSummary } from "@/components/client-quote-summary";
import { QuotePdfActions } from "@/components/quote-pdf-actions";
import { Badge } from "@/components/ui/badge";
import { buildQuotePdfModel } from "@/lib/calculations/quote-pdf";
import { copy } from "@/lib/copy";
import { getPublicSharedJob } from "@/lib/public-job";
import { formatDateDisplay } from "@/lib/validations/maintenance";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const job = await getPublicSharedJob(token);
  return {
    title: job?.title ?? copy.share.publicTitle,
  };
}

export default async function PublicJobSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const job = await getPublicSharedJob(token);

  if (!job) {
    notFound();
  }

  const workshopName =
    job.workshopName?.trim() || copy.share.workshopFallback;
  const quoteModel = buildQuotePdfModel({
    workshopName,
    jobTitle: job.title,
    vehicleLabel: job.vehicleLabel,
    customerName: job.customerName,
    date: job.date,
    km: job.km,
    description: job.description,
    ownerNotes: job.ownerNotes,
    quote: job.quote,
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <QuotePdfActions model={quoteModel} />

      <header className="grid gap-2 border-b border-border pb-4">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
          {workshopName}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl tracking-[0.04em]">{job.title}</h1>
          <Badge
            variant={job.status === "completed" ? "default" : "secondary"}
          >
            {copy.maintenance.statusOptions[job.status]}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{copy.share.publicHint}</p>
        {job.vehicleLabel ? (
          <p className="text-muted-foreground">{job.vehicleLabel}</p>
        ) : null}
        {job.customerName ? (
          <p className="text-sm text-muted-foreground">{job.customerName}</p>
        ) : null}
      </header>

      <section className="grid gap-4 text-sm">
        <DetailRow
          label={copy.maintenance.date}
          value={formatDateDisplay(job.date)}
        />
        <DetailRow
          label={copy.maintenance.km}
          value={
            <span className="numeric">{job.km.toLocaleString("es-VE")} km</span>
          }
        />
        <div className="grid gap-1">
          <p className="text-muted-foreground">{copy.maintenance.description}</p>
          <p className="whitespace-pre-wrap">{job.description}</p>
        </div>
        {job.ownerNotes ? (
          <div className="grid gap-1">
            <p className="text-muted-foreground">
              {copy.maintenance.ownerNotes}
            </p>
            <p className="whitespace-pre-wrap">{job.ownerNotes}</p>
          </div>
        ) : null}
      </section>

      <ClientQuoteSummary quote={job.quote} />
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
