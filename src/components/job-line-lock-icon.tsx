"use client";

import { BanknoteArrowUp, BanknoteCheck } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import type { JobLineLockStatus } from "@/lib/job-line-lock-status";
import { cn } from "@/lib/utils";

export function JobLineLockIcon({
  status,
  kind,
  className,
}: {
  status: JobLineLockStatus;
  kind: "part" | "labor";
  className?: string;
}) {
  const label =
    status === "paid"
      ? kind === "part"
        ? copy.parts.lineLock.paid
        : copy.labor.lineLock.paid
      : kind === "part"
        ? copy.parts.lineLock.waitingOnPayment
        : copy.labor.lineLock.waitingOnPayment;

  const Icon = status === "paid" ? BanknoteCheck : BanknoteArrowUp;
  const tone =
    status === "paid"
      ? "text-emerald-600 hover:text-emerald-700"
      : "text-orange-600 hover:text-orange-700";

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted",
              tone,
              className,
            )}
            aria-label={label}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
