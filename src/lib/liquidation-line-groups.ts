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

/**
 * Group attached/liquidated units by part or labor source for the detail table.
 */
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
    groups.push({
      key,
      label: first.label,
      jobTitle: first.jobTitle,
      maintenanceRecordId: first.maintenanceRecordId,
      units: sorted,
      totalCents: sorted.reduce((sum, unit) => sum + unit.amountCents, 0),
    });
  }

  return groups.sort((a, b) => a.label.localeCompare(b.label, "es"));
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
