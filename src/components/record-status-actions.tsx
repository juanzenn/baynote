"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateMaintenanceRecordStatus } from "@/lib/actions/maintenance";
import { copy } from "@/lib/copy";
import {
  recordStatusValues,
  type MaintenanceFormParsed,
} from "@/lib/validations/maintenance";

type Status = MaintenanceFormParsed["status"];

export function RecordStatusActions({
  recordId,
  status,
}: {
  recordId: string;
  status: Status;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function applyStatus(next: Status) {
    if (next === status) {
      return;
    }
    startTransition(async () => {
      const result = await updateMaintenanceRecordStatus(recordId, next);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      if (result.warning) {
        toast.warning(result.warning);
      }
      router.refresh();
    });
  }

  const canComplete = status === "draft" || status === "in_progress";
  const canMarkInProgress = status === "draft";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canMarkInProgress ? (
        <Button
          type="button"
          variant="outline"
          className="h-10"
          disabled={pending}
          onClick={() => applyStatus("in_progress")}
        >
          {copy.maintenance.markInProgress}
        </Button>
      ) : null}
      {canComplete ? (
        <Button
          type="button"
          className="h-10"
          disabled={pending}
          onClick={() => applyStatus("completed")}
        >
          {copy.maintenance.complete}
        </Button>
      ) : null}
      <Select
        value={status}
        disabled={pending}
        onValueChange={(value) => applyStatus(value as Status)}
      >
        <SelectTrigger
          className="h-10 w-[11.5rem]"
          aria-label={copy.maintenance.changeStatus}
        >
          <SelectValue placeholder={copy.maintenance.changeStatus} />
        </SelectTrigger>
        <SelectContent>
          {recordStatusValues.map((value) => (
            <SelectItem key={value} value={value}>
              {copy.maintenance.statusOptions[value]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
