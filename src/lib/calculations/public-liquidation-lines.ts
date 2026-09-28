import type { LiquidatableKind } from "@/lib/economics-types";

/** Raw unit from get_shared_liquidation (may include workshop sub-lines). */
export type PublicLiquidationUnitRaw = {
  id: string;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  jobTitle: string;
  partId: string | null;
  laborEntryId: string | null;
};

export type PublicLiquidationLineGroup = "part" | "labor";

/**
 * Client-facing line on the public payment page.
 * Part base/markup/delivery are folded into one row per part (ADR 0002).
 */
export type PublicLiquidationDisplayLine = {
  key: string;
  group: PublicLiquidationLineGroup;
  label: string;
  jobTitle: string;
  amountCents: number;
};

export type PublicLiquidationJobGroup = {
  key: string;
  jobTitle: string;
  lines: PublicLiquidationDisplayLine[];
  totalCents: number;
};

function isPartKind(kind: LiquidatableKind): boolean {
  return (
    kind === "part_base" ||
    kind === "part_markup" ||
    kind === "part_delivery"
  );
}

function sortByLabel(a: PublicLiquidationDisplayLine, b: PublicLiquidationDisplayLine) {
  return a.label.localeCompare(b.label, "es");
}

/**
 * Fold liquidatable units for customer display: one line per partId
 * (sum of base + markup + delivery), labor stays one line each.
 * Never exposes kind labels (recargo / entrega) to the client.
 * Parts and labor are returned as separate contiguous groups.
 */
export function foldPublicLiquidationLines(
  units: PublicLiquidationUnitRaw[],
): PublicLiquidationDisplayLine[] {
  const partLines = new Map<string, PublicLiquidationDisplayLine>();
  const laborLines: PublicLiquidationDisplayLine[] = [];

  for (const unit of units) {
    if (isPartKind(unit.kind) || unit.partId) {
      const foldKey = unit.partId ?? `label:${unit.label}:${unit.jobTitle}`;
      const existing = partLines.get(foldKey);
      if (existing) {
        existing.amountCents += unit.amountCents;
      } else {
        partLines.set(foldKey, {
          key: `part:${foldKey}`,
          group: "part",
          label: unit.label,
          jobTitle: unit.jobTitle,
          amountCents: unit.amountCents,
        });
      }
      continue;
    }

    laborLines.push({
      key: unit.laborEntryId
        ? `labor:${unit.laborEntryId}`
        : `unit:${unit.id}`,
      group: "labor",
      label: unit.label,
      jobTitle: unit.jobTitle,
      amountCents: unit.amountCents,
    });
  }

  return [
    ...[...partLines.values()].sort(sortByLabel),
    ...laborLines.sort(sortByLabel),
  ];
}

/** Nest folded public lines under each job title. */
export function groupPublicLiquidationLinesByJob(
  lines: PublicLiquidationDisplayLine[],
): PublicLiquidationJobGroup[] {
  const byJob = new Map<string, PublicLiquidationDisplayLine[]>();

  for (const line of lines) {
    const key = line.jobTitle.trim() || "—";
    const list = byJob.get(key);
    if (list) {
      list.push(line);
    } else {
      byJob.set(key, [line]);
    }
  }

  const jobs: PublicLiquidationJobGroup[] = [];
  for (const [jobTitle, jobLines] of byJob) {
    jobs.push({
      key: jobTitle,
      jobTitle,
      lines: jobLines,
      totalCents: jobLines.reduce((sum, line) => sum + line.amountCents, 0),
    });
  }

  return jobs.sort((a, b) => a.jobTitle.localeCompare(b.jobTitle, "es"));
}
