import {
  CircleCheck,
  CircleX,
  ClipboardList,
  Clock,
  Search,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { copy } from "@/lib/copy";
import type { LiquidationStatus } from "@/lib/economics-types";
import { cn } from "@/lib/utils";

const STATUS_META: Record<
  LiquidationStatus,
  {
    icon: LucideIcon;
    variant: "default" | "secondary" | "outline";
  }
> = {
  in_progress: {
    icon: ClipboardList,
    variant: "secondary",
  },
  waiting_on_payment: {
    icon: Clock,
    variant: "outline",
  },
  in_review: {
    icon: Search,
    variant: "default",
  },
  completed: {
    icon: CircleCheck,
    variant: "outline",
  },
  cancelled: {
    icon: CircleX,
    variant: "secondary",
  },
};

export function LiquidationStatusBadge({
  status,
  className,
}: {
  status: LiquidationStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <Badge variant={meta.variant} className={cn("gap-1", className)}>
      <Icon aria-hidden data-icon="inline-start" />
      {copy.liquidations.status[status]}
    </Badge>
  );
}
