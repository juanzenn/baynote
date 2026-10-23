import type { LiquidatableKind } from "@/lib/economics-types";

export type PublicLiquidationUnitRaw = {
  id: string;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  jobTitle: string;
  partId: string | null;
  laborEntryId: string | null;
  brand?: string | null;
  notes?: string | null;
};

export type PublicLiquidationLineGroup = "part" | "labor";

export type PublicLiquidationDisplayLine = {
  key: string;
  group: PublicLiquidationLineGroup;
  label: string;
  jobTitle: string;
  amountCents: number;
  /** Part brand when enriched from `parts`; absent on labor / older fixtures. */
  brand?: string | null;
  /** Part notes when enriched from `parts`; absent on labor / older fixtures. */
  notes?: string | null;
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

function sortByLabel(
  a: PublicLiquidationDisplayLine,
  b: PublicLiquidationDisplayLine,
) {
  return a.label.localeCompare(b.label, "es");
}

function trimOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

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
        if (!existing.brand) {
          existing.brand = trimOrNull(unit.brand);
        }
        if (!existing.notes) {
          existing.notes = trimOrNull(unit.notes);
        }
      } else {
        partLines.set(foldKey, {
          key: `part:${foldKey}`,
          group: "part",
          label: unit.label,
          jobTitle: unit.jobTitle,
          amountCents: unit.amountCents,
          brand: trimOrNull(unit.brand),
          notes: trimOrNull(unit.notes),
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
      brand: null,
      notes: null,
    });
  }

  return [
    ...[...partLines.values()].sort(sortByLabel),
    ...laborLines.sort(sortByLabel),
  ];
}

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

  return [...byJob.entries()]
    .map(([jobTitle, jobLines]) => ({
      key: jobTitle,
      jobTitle,
      lines: jobLines,
      totalCents: jobLines.reduce((sum, line) => sum + line.amountCents, 0),
    }))
    .sort((a, b) => a.jobTitle.localeCompare(b.jobTitle, "es"));
}
