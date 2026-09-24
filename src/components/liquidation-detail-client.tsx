"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  confirmLiquidation,
  reopenLiquidation,
  returnLiquidationToWaiting,
  sendLiquidationForPayment,
} from "@/lib/actions/liquidations";
import { LiquidationStatusBadge } from "@/components/liquidation-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import type { LiquidatableKind } from "@/lib/economics-types";
import {
  groupLiquidationUnits,
  groupSelectionState,
  type LiquidationLineGroup,
} from "@/lib/liquidation-line-groups";
import type { LiquidationDetail } from "@/lib/liquidations";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function kindLabel(kind: LiquidatableKind) {
  return copy.liquidations.kinds[kind];
}

function GroupCheckbox({
  state,
  disabled,
  onChange,
  "aria-label": ariaLabel,
}: {
  state: "all" | "some" | "none";
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  "aria-label": string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = state === "some";
    }
  }, [state]);

  return (
    <input
      ref={ref}
      type="checkbox"
      className="size-4 border border-border"
      checked={state === "all"}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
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
  const [page, setPage] = useState(0);

  /** Line selection only while arming the order; later statuses are read-only. */
  const canSelect = liquidation.status === "in_progress";

  const canConfirm =
    liquidation.status === "in_review" ||
    liquidation.status === "waiting_on_payment";

  const groups = useMemo(
    () => groupLiquidationUnits(liquidation.units),
    [liquidation.units],
  );

  const totalPages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageGroups = groups.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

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

  function toggleUnit(unitId: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(unitId);
      } else {
        next.delete(unitId);
      }
      return next;
    });
  }

  function toggleGroup(group: LiquidationLineGroup, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const unit of group.units) {
        if (checked) {
          next.add(unit.id);
        } else {
          next.delete(unit.id);
        }
      }
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(liquidation.units.map((unit) => unit.id)));
  }

  function clearSelection() {
    setSelected(new Set());
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.liquidations.title}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {liquidation.customerName}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <LiquidationStatusBadge status={liquidation.status} />
            <span className="text-sm text-muted-foreground">
              {formatUsd(liquidation.attachedTotalCents)}
            </span>
          </div>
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
            <Input
              readOnly
              value={publicUrl}
              className="h-10 min-w-[16rem] flex-1"
            />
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

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.08em]">
            {copy.liquidations.lines}
          </p>
          {canSelect ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="text-xs font-bold uppercase tracking-[0.08em] underline"
                onClick={selectAll}
              >
                {copy.liquidations.selectAll}
              </button>
              <button
                type="button"
                className="text-xs font-bold uppercase tracking-[0.08em] underline"
                onClick={clearSelection}
              >
                {copy.liquidations.clearSelection}
              </button>
            </div>
          ) : null}
        </div>

        {liquidation.status === "in_progress" ? (
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.sendHint}
          </p>
        ) : null}

        <div className="border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                {canSelect ? <TableHead className="w-10" /> : null}
                <TableHead>{copy.liquidations.columnConcept}</TableHead>
                <TableHead className="hidden sm:table-cell">
                  {copy.liquidations.columnKind}
                </TableHead>
                <TableHead className="text-right">
                  {copy.liquidations.columnAmount}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageGroups.map((group) => {
                const state = groupSelectionState(group, selected);
                const isLaborOnly =
                  group.units.length === 1 && group.units[0]?.kind === "labor";

                return (
                  <GroupRows
                    key={group.key}
                    group={group}
                    state={state}
                    canSelect={canSelect}
                    isLaborOnly={isLaborOnly}
                    selected={selected}
                    onToggleGroup={toggleGroup}
                    onToggleUnit={toggleUnit}
                  />
                );
              })}
            </TableBody>
          </Table>
        </div>

        {groups.length > PAGE_SIZE ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {copy.liquidations.pageStatus(safePage + 1, totalPages)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-8"
                disabled={safePage <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                {copy.liquidations.pagePrev}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-8"
                disabled={safePage >= totalPages - 1}
                onClick={() =>
                  setPage((p) => Math.min(totalPages - 1, p + 1))
                }
              >
                {copy.liquidations.pageNext}
              </Button>
            </div>
          </div>
        ) : null}

        {canSelect ? (
          <p className="numeric text-sm text-muted-foreground">
            {copy.liquidations.selectedCount(selected.size)} ·{" "}
            {copy.liquidations.selectedTotal}: {formatUsd(selectedTotal)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {liquidation.status === "in_progress" ? (
          <Button
            type="button"
            disabled={pending || !hasEnabledMethods || selected.size === 0}
            onClick={() => {
              if (!hasEnabledMethods) {
                toast.error(copy.liquidations.noMethods);
                return;
              }
              if (selected.size === 0) {
                toast.error(copy.liquidations.errors.selectUnits);
                return;
              }
              startTransition(async () => {
                const result = await sendLiquidationForPayment(liquidation.id, {
                  unitIds: [...selected],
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
          {canSelect ? null : (
            <p className="numeric text-sm font-medium">
              {copy.liquidations.total}: {formatUsd(liquidation.attachedTotalCents)}
            </p>
          )}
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
            {canSelect ? (
              <p className="numeric text-sm font-medium">
                {copy.liquidations.total}: {formatUsd(selectedTotal)}
              </p>
            ) : (
              <span />
            )}
            <Button
              type="button"
              disabled={
                pending ||
                (canSelect ? selected.size === 0 : liquidation.units.length === 0)
              }
              onClick={() => {
                const unitIds = canSelect
                  ? [...selected]
                  : liquidation.units.map((unit) => unit.id);
                if (unitIds.length === 0) {
                  toast.error(copy.liquidations.errors.selectUnits);
                  return;
                }
                startTransition(async () => {
                  const result = await confirmLiquidation(liquidation.id, {
                    unitIds,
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

function GroupRows({
  group,
  state,
  canSelect,
  isLaborOnly,
  selected,
  onToggleGroup,
  onToggleUnit,
}: {
  group: LiquidationLineGroup;
  state: "all" | "some" | "none";
  canSelect: boolean;
  isLaborOnly: boolean;
  selected: Set<string>;
  onToggleGroup: (group: LiquidationLineGroup, checked: boolean) => void;
  onToggleUnit: (unitId: string, checked: boolean) => void;
}) {
  if (isLaborOnly) {
    const unit = group.units[0]!;
    return (
      <TableRow>
        {canSelect ? (
          <TableCell>
            <input
              type="checkbox"
              className="size-4 border border-border"
              checked={selected.has(unit.id)}
              disabled={unit.status === "liquidated"}
              aria-label={unit.label}
              onChange={(event) =>
                onToggleUnit(unit.id, event.target.checked)
              }
            />
          </TableCell>
        ) : null}
        <TableCell>
          <p className="font-medium">{group.label}</p>
          <p className="text-xs text-muted-foreground">{group.jobTitle}</p>
        </TableCell>
        <TableCell className="hidden sm:table-cell">
          {kindLabel(unit.kind)}
        </TableCell>
        <TableCell className="numeric text-right">
          {formatUsd(unit.amountCents)}
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      <TableRow className="bg-muted/30">
        {canSelect ? (
          <TableCell>
            <GroupCheckbox
              state={state}
              disabled={group.units.every((u) => u.status === "liquidated")}
              aria-label={group.label}
              onChange={(checked) => onToggleGroup(group, checked)}
            />
          </TableCell>
        ) : null}
        <TableCell colSpan={2}>
          <p className="font-medium">{group.label}</p>
          <p className="text-xs text-muted-foreground">{group.jobTitle}</p>
        </TableCell>
        <TableCell className="numeric text-right font-medium">
          {formatUsd(group.totalCents)}
        </TableCell>
      </TableRow>
      {group.units.map((unit) => (
        <TableRow key={unit.id}>
          {canSelect ? (
            <TableCell>
              <input
                type="checkbox"
                className="size-4 border border-border"
                checked={selected.has(unit.id)}
                disabled={unit.status === "liquidated"}
                aria-label={`${group.label} ${kindLabel(unit.kind)}`}
                onChange={(event) =>
                  onToggleUnit(unit.id, event.target.checked)
                }
              />
            </TableCell>
          ) : null}
          <TableCell>
            <p className={cn("text-sm text-muted-foreground", canSelect && "pl-4")}>
              {kindLabel(unit.kind)}
            </p>
          </TableCell>
          <TableCell className="hidden sm:table-cell text-muted-foreground">
            {kindLabel(unit.kind)}
          </TableCell>
          <TableCell className="numeric text-right">
            {formatUsd(unit.amountCents)}
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}
