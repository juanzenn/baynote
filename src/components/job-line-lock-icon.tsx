"use client";

import { CircleCheck, Clock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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

  const Icon = status === "paid" ? CircleCheck : Clock;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("size-8 shrink-0 text-muted-foreground", className)}
      aria-label={label}
      title={label}
      onClick={() => {
        toast.message(label);
      }}
    >
      <Icon className="size-4" aria-hidden />
    </Button>
  );
}
