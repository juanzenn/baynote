import { Bike, Package, Percent, Wrench, type LucideIcon } from "lucide-react";

import { copy } from "@/lib/copy";
import type { PayableOweKind } from "@/lib/economics-types";

const KIND_ICONS: Record<PayableOweKind, LucideIcon> = {
  part_delivery: Bike,
  part_markup: Percent,
  part_base: Package,
  labor: Wrench,
};

export function OweKindBadge({ kind }: { kind: PayableOweKind }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>{copy.oweLines.kinds[kind]}</span>
    </span>
  );
}
