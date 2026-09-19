"use client";

import { useState, type ReactNode } from "react";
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
import { canCloseConfirmDialog } from "@/lib/confirm-dialog";
import { copy } from "@/lib/copy";

/**
 * Confirm a destructive action and keep the modal up with a loading
 * state until the request finishes. `useTransition` is the wrong signal
 * here: `isPending` flips false on the first `await`, so photo deletes
 * looked idle while Storage was still working.
 */
export function ConfirmDeleteDialog({
  trigger,
  title,
  description,
  actionLabel,
  fallbackError = copy.photos.errors.remove,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  fallbackError?: string;
  onConfirm: () => Promise<{ error?: string; success?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (pending) return;
    setPending(true);
    try {
      const result = await onConfirm();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.success) {
        toast.success(result.success);
      }
      setOpen(false);
    } catch {
      toast.error(fallbackError);
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!canCloseConfirmDialog(pending) && !next) return;
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent aria-busy={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {copy.common.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            {pending ? copy.common.loading : actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
