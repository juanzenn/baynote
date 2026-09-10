"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { archiveVehicle, restoreVehicle } from "@/lib/actions/vehicles";
import { copy } from "@/lib/copy";

export function VehicleArchiveActions({
  vehicleId,
  status,
}: {
  vehicleId: string;
  status: "active" | "archived";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (status === "archived") {
    return (
      <Button
        type="button"
        variant="outline"
        className="h-10"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const result = await restoreVehicle(vehicleId);
            if (result.error) {
              toast.error(result.error);
              return;
            }
            toast.success(result.success);
            router.refresh();
          });
        }}
      >
        {pending ? copy.common.loading : copy.vehicles.restore}
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="h-10" disabled={pending}>
          {copy.vehicles.archive}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.vehicles.archiveConfirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {copy.vehicles.archiveConfirmBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await archiveVehicle(vehicleId);
                if (result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {pending ? copy.common.loading : copy.vehicles.archiveConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
