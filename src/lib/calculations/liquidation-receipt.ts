import {
  foldPublicLiquidationLines,
  groupPublicLiquidationLinesByJob,
  type PublicLiquidationDisplayLine,
  type PublicLiquidationUnitRaw,
} from "@/lib/calculations/public-liquidation-lines";
import type { LiquidatableUnitRow } from "@/lib/economics-types";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export type LiquidationReceiptLine = {
  label: string;
  amountCents: number;
};

export type LiquidationReceiptJob = {
  jobTitle: string;
  lines: LiquidationReceiptLine[];
  totalCents: number;
};

export type LiquidationReceiptModel = {
  workshopName: string;
  customerName: string;
  /** Display date (dd/mm/yyyy) when an issue timestamp is available. */
  issuedAtLabel: string | null;
  paymentMethodLabel: string | null;
  paymentReference: string | null;
  jobs: LiquidationReceiptJob[];
  totalCents: number;
};

export type BuildLiquidationReceiptInput = {
  workshopName: string;
  customerName: string;
  confirmedAt: string | null;
  clientSubmittedAt: string | null;
  paymentMethodLabel: string | null;
  paymentReference: string | null;
  lines: PublicLiquidationDisplayLine[];
};

export function liquidationReceiptAvailable(
  status:
    | "in_progress"
    | "waiting_on_payment"
    | "in_review"
    | "completed"
    | "cancelled",
): boolean {
  return status === "in_review" || status === "completed";
}

export function unitsToPublicLiquidationRaw(
  units: LiquidatableUnitRow[],
): PublicLiquidationUnitRaw[] {
  return units.map((unit) => ({
    id: unit.id,
    kind: unit.kind,
    label: unit.label,
    amountCents: unit.amountCents,
    jobTitle: unit.jobTitle,
    partId: unit.partId,
    laborEntryId: unit.laborEntryId,
  }));
}

function pickIssuedAtIso(
  confirmedAt: string | null,
  clientSubmittedAt: string | null,
): string | null {
  return confirmedAt ?? clientSubmittedAt;
}

export function buildLiquidationReceiptModel(
  input: BuildLiquidationReceiptInput,
): LiquidationReceiptModel {
  const jobs = groupPublicLiquidationLinesByJob(input.lines).map((job) => ({
    jobTitle: job.jobTitle,
    lines: job.lines.map((line) => ({
      label: line.label,
      amountCents: line.amountCents,
    })),
    totalCents: job.totalCents,
  }));

  const totalCents = jobs.reduce((sum, job) => sum + job.totalCents, 0);
  const issuedAtIso = pickIssuedAtIso(
    input.confirmedAt,
    input.clientSubmittedAt,
  );

  return {
    workshopName: input.workshopName.trim() || "—",
    customerName: input.customerName.trim() || "—",
    issuedAtLabel: issuedAtIso ? formatDateDisplay(issuedAtIso) : null,
    paymentMethodLabel: input.paymentMethodLabel,
    paymentReference: input.paymentReference?.trim() || null,
    jobs,
    totalCents,
  };
}

/** Owner units → customer-safe folded receipt model. */
export function buildLiquidationReceiptFromUnits(
  input: Omit<BuildLiquidationReceiptInput, "lines"> & {
    units: LiquidatableUnitRow[];
  },
): LiquidationReceiptModel {
  const lines = foldPublicLiquidationLines(
    unitsToPublicLiquidationRaw(input.units),
  );
  return buildLiquidationReceiptModel({ ...input, lines });
}

export function liquidationReceiptFilename(
  model: Pick<LiquidationReceiptModel, "customerName" | "issuedAtLabel">,
): string {
  const slug = model.customerName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const datePart = model.issuedAtLabel
    ? model.issuedAtLabel.replace(/\//g, "-")
    : "recibo";
  const base = slug ? `recibo-${slug}-${datePart}` : `recibo-${datePart}`;
  return `${base}.pdf`;
}
