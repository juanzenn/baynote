"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { payNomina } from "@/lib/actions/owe-lines";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import type { NominaMemberGroup } from "@/lib/owe-line-types";
import { destinationLabel } from "@/lib/destination-label";
import { routes } from "@/lib/routes";
import { OweKindBadge } from "@/components/owe-kind-badge";
import { Button } from "@/components/ui/button";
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

export function NominaMemberCard({
  group,
  canEditWorkshopPagos,
}: {
  group: NominaMemberGroup;
  /** Ajustes → Pagos is owner-only; administrators cannot fix the owner's destinations. */
  canEditWorkshopPagos: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(group.unpaid.map((line) => line.id)),
  );
  const [destinationId, setDestinationId] = useState(
    group.destinations[0]?.id ?? "",
  );

  const selectedLines = group.unpaid.filter((line) => selected.has(line.id));
  const selectedTotal = selectedLines.reduce(
    (sum, line) => sum + line.amountCents,
    0,
  );

  function toggle(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function selectAll(on: boolean) {
    setSelected(on ? new Set(group.unpaid.map((l) => l.id)) : new Set());
  }

  function onPay() {
    startTransition(async () => {
      const result = await payNomina({
        memberUserId: group.memberUserId,
        lineIds: [...selected],
        destinationId,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      router.refresh();
    });
  }

  return (
    <li className="grid gap-3 border border-border px-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="grid gap-0.5">
          <p className="font-medium">{group.memberName}</p>
          <p className="text-xs text-muted-foreground">
            {copy.nomina.lineCount(group.unpaid.length)} ·{" "}
            {formatUsd(group.unpaidTotalCents)}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(true)}
          >
            {copy.nomina.selectAll}
          </button>
          <button
            type="button"
            className="underline-offset-2 hover:underline"
            onClick={() => selectAll(false)}
          >
            {copy.nomina.selectNone}
          </button>
        </div>
      </div>

      <ul className="grid gap-2">
        {group.unpaid.map((line) => (
          <li
            key={line.id}
            className="flex flex-wrap items-start gap-3 border border-border/70 px-3 py-2"
          >
            <input
              type="checkbox"
              checked={selected.has(line.id)}
              onChange={(event) => toggle(line.id, event.target.checked)}
              aria-label={line.label}
              className="mt-1 size-4 accent-primary"
            />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <p className="text-sm font-medium">{line.label}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <OweKindBadge kind={line.kind} />
                {line.customerName ? (
                  <span>· {line.customerName}</span>
                ) : null}
              </div>
            </div>
            <p className="numeric text-sm font-medium">
              {formatUsd(line.amountCents)}
            </p>
          </li>
        ))}
      </ul>

      {group.destinations.length === 0 ? (
        <div className="grid gap-2 text-sm text-muted-foreground">
          <p>{copy.nomina.noDestinations}</p>
          {group.usesWorkshopPagos && !canEditWorkshopPagos ? null : (
            <Button asChild variant="outline" className="w-fit">
              <Link
                href={
                  group.usesWorkshopPagos
                    ? routes.settingsSection("pagos")
                    : routes.cuentaMember(group.memberUserId)
                }
              >
                {group.usesWorkshopPagos
                  ? copy.cuentas.openPagos
                  : copy.nomina.openCuentas}
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {copy.nomina.destination}
            </label>
            <Select value={destinationId} onValueChange={setDestinationId}>
              <SelectTrigger>
                <SelectValue placeholder={copy.nomina.destinationPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {group.destinations.map((dest) => (
                  <SelectItem key={dest.id} value={dest.id}>
                    {destinationLabel(dest.kind, dest)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <p className="text-sm">
              <span className="text-muted-foreground">
                {copy.nomina.selectedTotal}:{" "}
              </span>
              <span className="numeric font-medium">
                {formatUsd(selectedTotal)}
              </span>
            </p>
            <Button
              type="button"
              disabled={
                pending || selected.size === 0 || !destinationId
              }
              onClick={onPay}
            >
              {pending ? copy.nomina.paying : copy.nomina.pay}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
