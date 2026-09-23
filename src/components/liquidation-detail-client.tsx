"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  confirmLiquidation,
  reopenLiquidation,
  returnLiquidationToWaiting,
  sendLiquidationForPayment,
} from "@/lib/actions/liquidations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/lib/copy";
import type { LiquidatableKind } from "@/lib/economics-types";
import type { LiquidationDetail } from "@/lib/liquidations";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function kindLabel(kind: LiquidatableKind) {
  return copy.liquidations.kinds[kind];
}

export function LiquidationDetailClient({
  liquidation,
  hasEnabledMethods,
}: {
  liquidation: LiquidationDetail;
  hasEnabledMethods: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(liquidation.units.map((unit) => unit.id)),
  );
  const [notes, setNotes] = useState(liquidation.notes ?? "");

  const canConfirm =
    liquidation.status === "in_review" ||
    liquidation.status === "waiting_on_payment";

  const selectedTotal = useMemo(
    () =>
      liquidation.units
        .filter((unit) => selected.has(unit.id))
        .reduce((sum, unit) => sum + unit.amountCents, 0),
    [liquidation.units, selected],
  );

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${routes.publicLiquidation(liquidation.shareToken)}`
      : routes.publicLiquidation(liquidation.shareToken);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.liquidations.title}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {liquidation.customerName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.status[liquidation.status]} ·{" "}
            {formatUsd(liquidation.attachedTotalCents)}
          </p>
        </div>
        <Button asChild variant="outline" className="h-9">
          <Link href={routes.liquidations}>{copy.liquidations.back}</Link>
        </Button>
      </div>

      {liquidation.status !== "in_progress" ? (
        <div className="grid gap-2 border border-border p-4">
          <p className="text-xs font-bold uppercase tracking-[0.08em]">
            {copy.liquidations.shareLink}
          </p>
          <div className="flex flex-wrap gap-2">
            <Input readOnly value={publicUrl} className="h-10 min-w-[16rem] flex-1" />
            <Button
              type="button"
              className="h-10"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `${window.location.origin}${routes.publicLiquidation(liquidation.shareToken)}`,
                  );
                  toast.success(copy.liquidations.linkCopied);
                } catch {
                  toast.error(copy.liquidations.copyFailed);
                }
              }}
            >
              {copy.liquidations.shareLink}
            </Button>
          </div>
        </div>
      ) : null}

      {liquidation.status === "in_review" ||
      liquidation.clientPaymentMethodKind ? (
        <div className="grid gap-2 border border-border p-4">
          <p className="text-xs font-bold uppercase tracking-[0.08em]">
            {copy.liquidations.clientClaim}
          </p>
          <p className="text-sm">
            {copy.liquidations.clientMethod}:{" "}
            {liquidation.clientPaymentMethodKind
              ? copy.paymentMethods.kinds[liquidation.clientPaymentMethodKind]
              : "—"}
          </p>
          <p className="text-sm">
            {copy.liquidations.clientReference}:{" "}
            {liquidation.clientPaymentReference || "—"}
          </p>
        </div>
      ) : null}

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.08em]">
            {copy.liquidations.lines}
          </p>
          {canConfirm ? (
            <button
              type="button"
              className="text-xs font-bold uppercase tracking-[0.08em] underline"
              onClick={() =>
                setSelected(new Set(liquidation.units.map((unit) => unit.id)))
              }
            >
              {copy.liquidations.selectAll}
            </button>
          ) : null}
        </div>
        <ul className="grid gap-2">
          {liquidation.units.map((unit) => (
            <li
              key={unit.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-border px-3 py-2"
            >
              <div className="flex min-w-0 items-start gap-3">
                {canConfirm ? (
                  <input
                    type="checkbox"
                    className="mt-1 size-4 border border-border"
                    checked={selected.has(unit.id)}
                    disabled={unit.status === "liquidated"}
                    onChange={(event) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (event.target.checked) {
                          next.add(unit.id);
                        } else {
                          next.delete(unit.id);
                        }
                        return next;
                      });
                    }}
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{unit.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {unit.jobTitle} · {kindLabel(unit.kind)}
                    {unit.status === "liquidated"
                      ? ` · ${copy.liquidations.status.completed}`
                      : ""}
                  </p>
                </div>
              </div>
              <p className="numeric text-sm">{formatUsd(unit.amountCents)}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2">
        {liquidation.status === "in_progress" ? (
          <Button
            type="button"
            disabled={pending || !hasEnabledMethods}
            onClick={() => {
              if (!hasEnabledMethods) {
                toast.error(copy.liquidations.noMethods);
                return;
              }
              startTransition(async () => {
                const result = await sendLiquidationForPayment(liquidation.id);
                if (result && "error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {pending ? copy.common.loading : copy.liquidations.send}
          </Button>
        ) : null}

        {liquidation.status === "waiting_on_payment" ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await reopenLiquidation(liquidation.id);
                if (result && "error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {pending ? copy.common.loading : copy.liquidations.reopen}
          </Button>
        ) : null}

        {liquidation.status === "in_review" ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await returnLiquidationToWaiting(liquidation.id);
                if (result && "error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {pending ? copy.common.loading : copy.liquidations.return}
          </Button>
        ) : null}
      </div>

      {canConfirm ? (
        <div className="grid gap-3 border border-border p-4">
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.confirmHint}
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="liq-notes">{copy.liquidations.notes}</Label>
            <Input
              id="liq-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={copy.liquidations.notesPlaceholder}
              className="h-10"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="numeric text-sm font-medium">
              {copy.liquidations.total}: {formatUsd(selectedTotal)}
            </p>
            <Button
              type="button"
              disabled={pending || selected.size === 0}
              onClick={() => {
                startTransition(async () => {
                  const result = await confirmLiquidation(liquidation.id, {
                    unitIds: [...selected],
                    notes,
                  });
                  if (result && "error" in result && result.error) {
                    toast.error(result.error);
                    return;
                  }
                  toast.success(result.success);
                  router.refresh();
                });
              }}
            >
              {pending ? copy.common.loading : copy.liquidations.confirm}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
