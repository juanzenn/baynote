import type {
  LiquidatableKind,
  LiquidatableUnitRow,
} from "@/lib/economics-types";

export type LiquidationLineGroup = {
  key: string;
  label: string;
  jobTitle: string;
  maintenanceRecordId: string;
  units: LiquidatableUnitRow[];
  totalCents: number;
  /** From live part join when this group is a part line. */
  brand: string | null;
  notes: string | null;
};

export type LiquidationJobGroup = {
  key: string;
  maintenanceRecordId: string;
  jobTitle: string;
  lines: LiquidationLineGroup[];
  totalCents: number;
};

const KIND_ORDER: Record<LiquidatableKind, number> = {
  part_base: 0,
  part_markup: 1,
  part_delivery: 2,
  labor: 3,
};

function groupKey(unit: LiquidatableUnitRow): string {
  if (unit.partId) {
    return `part:${unit.partId}`;
  }
  if (unit.laborEntryId) {
    return `labor:${unit.laborEntryId}`;
  }
  return `unit:${unit.id}`;
}

function sortUnits(units: LiquidatableUnitRow[]): LiquidatableUnitRow[] {
  return [...units].sort(
    (a, b) => (KIND_ORDER[a.kind] ?? 99) - (KIND_ORDER[b.kind] ?? 99),
  );
}

export function groupLiquidationUnits(
  units: LiquidatableUnitRow[],
): LiquidationLineGroup[] {
  const map = new Map<string, LiquidatableUnitRow[]>();

  for (const unit of units) {
    const key = groupKey(unit);
    const list = map.get(key);
    if (list) {
      list.push(unit);
    } else {
      map.set(key, [unit]);
    }
  }

  const groups: LiquidationLineGroup[] = [];
  for (const [key, groupUnits] of map) {
    const sorted = sortUnits(groupUnits);
    const first = sorted[0];
    if (!first) {
      continue;
    }
    const withMeta = sorted.find(
      (unit) => unit.brand != null || unit.notes != null,
    );
    groups.push({
      key,
      label: first.label,
      jobTitle: first.jobTitle,
      maintenanceRecordId: first.maintenanceRecordId,
      units: sorted,
      totalCents: sorted.reduce((sum, unit) => sum + unit.amountCents, 0),
      brand: withMeta?.brand ?? first.brand ?? null,
      notes: withMeta?.notes ?? first.notes ?? null,
    });
  }

  return groups.sort((a, b) => a.label.localeCompare(b.label, "es"));
}

export function groupLiquidationUnitsByJob(
  units: LiquidatableUnitRow[],
): LiquidationJobGroup[] {
  const byJob = new Map<string, LiquidationLineGroup[]>();

  for (const line of groupLiquidationUnits(units)) {
    const key = line.maintenanceRecordId || `title:${line.jobTitle}`;
    const list = byJob.get(key);
    if (list) {
      list.push(line);
    } else {
      byJob.set(key, [line]);
    }
  }

  const jobs: LiquidationJobGroup[] = [];
  for (const [key, jobLines] of byJob) {
    const first = jobLines[0];
    if (!first) {
      continue;
    }
    jobs.push({
      key,
      maintenanceRecordId: first.maintenanceRecordId,
      jobTitle: first.jobTitle,
      lines: jobLines,
      totalCents: jobLines.reduce((sum, line) => sum + line.totalCents, 0),
    });
  }

  return jobs.sort((a, b) => a.jobTitle.localeCompare(b.jobTitle, "es"));
}

export function groupSelectionState(
  group: LiquidationLineGroup,
  selected: Set<string>,
): "all" | "some" | "none" {
  const ids = group.units.map((unit) => unit.id);
  if (ids.length === 0) {
    return "none";
  }
  const count = ids.filter((id) => selected.has(id)).length;
  if (count === 0) {
    return "none";
  }
  if (count === ids.length) {
    return "all";
  }
  return "some";
}
