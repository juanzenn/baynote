"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { withdrawUtilidad } from "@/lib/actions/utilidad";
import { copy } from "@/lib/copy";
import { destinationLabel } from "@/lib/destination-label";
import { centsToDollarString } from "@/lib/money";
import type { PaymentDestinationRow } from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

export function UtilidadWithdrawForm({
  availableCents,
  destinations,
}: {
  availableCents: number;
  destinations: PaymentDestinationRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amountDollars, setAmountDollars] = useState(
    availableCents > 0 ? centsToDollarString(availableCents) : "",
  );
  const [destinationId, setDestinationId] = useState(
    destinations[0]?.id ?? "",
  );
  const [notes, setNotes] = useState("");

  if (destinations.length === 0) {
    return (
      <div className="grid gap-2 text-sm text-muted-foreground">
        <p>{copy.utilidad.noDestinations}</p>
        <Button asChild variant="outline" className="w-fit">
          <Link href={routes.settingsSection("pagos")}>
            {copy.utilidad.openPagos}
          </Link>
        </Button>
      </div>
    );
  }

  if (availableCents <= 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {copy.utilidad.emptyAvailable}
      </p>
    );
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await withdrawUtilidad({
        amountDollars,
        destinationId,
        notes: notes.trim() || undefined,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setNotes("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-1.5">
        <label
          htmlFor="utilidad-amount"
          className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground"
        >
          {copy.utilidad.amount}
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            $
          </span>
          <Input
            id="utilidad-amount"
            className="numeric pl-7"
            inputMode="decimal"
            value={amountDollars}
            onChange={(event) => setAmountDollars(event.target.value)}
            placeholder={copy.utilidad.amountPlaceholder}
            disabled={pending}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {copy.utilidad.available}: {formatUsd(availableCents)}
        </p>
      </div>

      <div className="grid gap-1.5">
        <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {copy.utilidad.destination}
        </label>
        <Select
          value={destinationId}
          onValueChange={setDestinationId}
          disabled={pending}
        >
          <SelectTrigger>
            <SelectValue placeholder={copy.utilidad.destinationPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {destinations.map((dest) => (
              <SelectItem key={dest.id} value={dest.id}>
                {destinationLabel(dest.kind, dest)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <label
          htmlFor="utilidad-notes"
          className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground"
        >
          {copy.utilidad.notes}
        </label>
        <Input
          id="utilidad-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={copy.utilidad.notesPlaceholder}
          disabled={pending}
        />
      </div>

      <Button
        type="submit"
        disabled={pending || !destinationId || !amountDollars.trim()}
        className="w-fit"
      >
        {pending ? copy.utilidad.withdrawing : copy.utilidad.withdraw}
      </Button>
    </form>
  );
}
