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
import { archiveCustomer, restoreCustomer } from "@/lib/actions/customers";
import { copy } from "@/lib/copy";

export function CustomerArchiveActions({
  customerId,
  status,
}: {
  customerId: string;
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
            const result = await restoreCustomer(customerId);
            if (result.error) {
              toast.error(result.error);
              return;
            }
            toast.success(result.success);
            router.refresh();
          });
        }}
      >
        {pending ? copy.common.loading : copy.customers.restore}
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="h-10" disabled={pending}>
          {copy.customers.archive}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.customers.archiveConfirmTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {copy.customers.archiveConfirmBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await archiveCustomer(customerId);
                if (result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {pending ? copy.common.loading : copy.customers.archiveConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
