"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  confirmLiquidation,
  discardLiquidation,
  reopenLiquidation,
  reportManualPayment,
  returnLiquidationToWaiting,
  sendLiquidationForPayment,
} from "@/lib/actions/liquidations";
import { CollapseChevron } from "@/components/collapse-chevron";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { ImagePicker } from "@/components/image-picker";
import { LiquidationReceiptActions } from "@/components/liquidation-receipt-actions";
import { LiquidationStatusBadge } from "@/components/liquidation-status-badge";
import { PaymentMethodDestinations } from "@/components/payment-method-destinations";
import { PaymentPlanSection } from "@/components/payment-plan-section";
import { Button } from "@/components/ui/button";
import { canDiscardLiquidation } from "@/lib/liquidation-discard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  buildLiquidationReceiptFromUnits,
  liquidationReceiptAvailable,
} from "@/lib/calculations/liquidation-receipt";
import { copy } from "@/lib/copy";
import type {
  LiquidatableKind,
  WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import {
  revokeProcessedPreview,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import {
  groupLiquidationUnitsByJob,
  groupSelectionState,
  type LiquidationJobGroup,
  type LiquidationLineGroup,
} from "@/lib/liquidation-line-groups";
import type { LiquidationDetail } from "@/lib/liquidations";
import { centsToDollarString } from "@/lib/money";
import type { LiquidationPaymentPlanDetail } from "@/lib/payment-plans";
import { routes } from "@/lib/routes";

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
  paymentMethods,
  workshopName,
  paymentPlan,
  isOwner,
}: {
  liquidation: LiquidationDetail;
  paymentMethods: WorkshopPaymentMethodRow[];
  workshopName: string;
  paymentPlan: LiquidationPaymentPlanDetail | null;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(liquidation.units.map((unit) => unit.id)),
  );
  const [notes, setNotes] = useState(liquidation.notes ?? "");
  const [page, setPage] = useState(0);
  const [manualOpen, setManualOpen] = useState(false);
  const [methodId, setMethodId] = useState(paymentMethods[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<ProcessedWorkshopImage | null>(null);

  const hasEnabledMethods = paymentMethods.length > 0;
  const canSelect = liquidation.status === "in_progress";
  const canConfirm = liquidation.status === "in_review";
  const canDiscard = canDiscardLiquidation(liquidation.status);
  const discardControl = canDiscard ? (
    <ConfirmDeleteDialog
      title={copy.liquidations.discardConfirmTitle}
      description={copy.liquidations.discardConfirmBody}
      actionLabel={copy.liquidations.discardConfirmAction}
      fallbackError={copy.liquidations.errors.discard}
      trigger={
        <Button type="button" variant="outline" disabled={pending}>
          {copy.liquidations.discard}
        </Button>
      }
      onConfirm={async () => {
        const result = await discardLiquidation(liquidation.id);
        if (result && "error" in result && result.error) {
          return { error: result.error };
        }
        router.push(routes.liquidations);
        return { success: result.success };
      }}
    />
  ) : null;

  const selectedMethod = useMemo(
    () => paymentMethods.find((method) => method.id === methodId),
    [paymentMethods, methodId],
  );

  const jobs = useMemo(
    () => groupLiquidationUnitsByJob(liquidation.units),
    [liquidation.units],
  );

  const totalPages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageJobs = jobs.slice(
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

  const showReceipt = liquidationReceiptAvailable(liquidation.status);
  const receiptModel = useMemo(() => {
    if (!showReceipt) {
      return null;
    }
    return buildLiquidationReceiptFromUnits({
      workshopName,
      customerName: liquidation.customerName,
      confirmedAt: liquidation.confirmedAt,
      clientSubmittedAt: liquidation.clientSubmittedAt,
      paymentMethodLabel: liquidation.clientPaymentMethodKind
        ? copy.paymentMethods.kinds[liquidation.clientPaymentMethodKind]
        : null,
      paymentReference: liquidation.clientPaymentReference,
      units: liquidation.units,
    });
  }, [liquidation, showReceipt, workshopName]);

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
          {receiptModel ? (
            <div className="grid gap-2 border-t border-border pt-3">
              <p className="text-xs font-bold uppercase tracking-[0.08em]">
                {copy.liquidations.receipt.documentTitle}
              </p>
              <LiquidationReceiptActions model={receiptModel} />
            </div>
          ) : null}
        </div>
      ) : null}

      <PaymentPlanSection
        liquidationId={liquidation.id}
        liquidationStatus={liquidation.status}
        orderTotalCents={liquidation.attachedTotalCents}
        plan={paymentPlan}
        isOwner={isOwner}
        paymentMethods={paymentMethods}
      />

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
          <div className="grid gap-1.5">
            <p className="text-sm">{copy.liquidations.clientProof}</p>
            {liquidation.clientPaymentProofUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed storage URLs
              <img
                src={liquidation.clientPaymentProofUrl}
                alt={copy.liquidations.clientProof}
                className="max-h-64 w-full max-w-md border border-border object-contain bg-muted/40"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {copy.liquidations.clientProofMissing}
              </p>
            )}
          </div>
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

        <div className="grid gap-4">
          {pageJobs.map((job) => (
            <JobLinesTable
              key={job.key}
              job={job}
              canSelect={canSelect}
              selected={selected}
              onToggleGroup={toggleGroup}
              onToggleUnit={toggleUnit}
            />
          ))}
        </div>

        {jobs.length > PAGE_SIZE ? (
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
          <>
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
                  const result = await sendLiquidationForPayment(
                    liquidation.id,
                    { unitIds: [...selected] },
                  );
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
            {discardControl}
          </>
        ) : null}

        {liquidation.status === "waiting_on_payment" ? (
          <>
            {!(paymentPlan && paymentPlan.status === "active") ? (
              <>
                {!hasEnabledMethods ? (
                  <p className="basis-full text-sm text-muted-foreground">
                    {copy.liquidations.noMethods}
                  </p>
                ) : null}
                <Button
                  type="button"
                  disabled={pending || !hasEnabledMethods}
                  onClick={() => {
                    if (!hasEnabledMethods) {
                      toast.error(copy.liquidations.noMethods);
                      return;
                    }
                    setManualOpen(true);
                  }}
                >
                  {copy.liquidations.reportManual}
                </Button>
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
              </>
            ) : null}
            {discardControl}
          </>
        ) : null}
      </div>

      {canConfirm ? (
        <div className="grid gap-3 border border-border p-4">
          {canSelect ? null : (
            <p className="numeric text-sm font-medium">
              {copy.liquidations.total}:{" "}
              {formatUsd(liquidation.attachedTotalCents)}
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
            <div className="flex flex-wrap items-center gap-2">
              {discardControl}
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await returnLiquidationToWaiting(
                      liquidation.id,
                    );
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
              <Button
                type="button"
                disabled={
                  pending ||
                  (canSelect
                    ? selected.size === 0
                    : liquidation.units.length === 0)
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
        </div>
      ) : null}

      <Dialog
        open={manualOpen}
        onOpenChange={(open) => {
          setManualOpen(open);
          if (!open) {
            revokeProcessedPreview(proof);
            setProof(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.liquidations.reportManualTitle}</DialogTitle>
            <DialogDescription>
              {copy.liquidations.reportManualHint}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <p className="numeric text-sm font-medium">
              {copy.liquidations.total}:{" "}
              {formatUsd(liquidation.attachedTotalCents)}
            </p>

            <div className="grid gap-1.5">
              <Label htmlFor="manual-method">
                {copy.liquidations.public.method}
              </Label>
              <select
                id="manual-method"
                className="h-10 border border-border bg-background px-3 text-sm"
                value={methodId}
                onChange={(event) => setMethodId(event.target.value)}
              >
                {paymentMethods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {copy.paymentMethods.kinds[method.kind]}
                  </option>
                ))}
              </select>
            </div>

            {selectedMethod ? (
              <div className="grid gap-1 text-sm text-muted-foreground">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">
                  {copy.liquidations.public.destinations}
                </p>
                <PaymentMethodDestinations method={selectedMethod} />
              </div>
            ) : null}

            {selectedMethod?.kind !== "efectivo" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="manual-reference">
                  {copy.liquidations.public.reference}
                </Label>
                <Input
                  id="manual-reference"
                  className="h-10"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder={copy.liquidations.public.referenceHint}
                />
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <ImagePicker
                label={copy.liquidations.public.proof}
                value={proof}
                onChange={setProof}
                disabled={pending}
              />
              <p className="text-sm text-muted-foreground">
                {copy.liquidations.public.proofHint}
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="manual-notes">{copy.liquidations.notes}</Label>
              <Input
                id="manual-notes"
                className="h-10"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={copy.liquidations.notesPlaceholder}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              disabled={pending || !methodId}
              onClick={() => {
                if (!methodId) {
                  toast.error(copy.liquidations.public.errors.method);
                  return;
                }
                if (
                  selectedMethod?.kind !== "efectivo" &&
                  reference.trim() === ""
                ) {
                  toast.error(copy.liquidations.public.errors.reference);
                  return;
                }
                if (!proof) {
                  toast.error(copy.liquidations.public.errors.proof);
                  return;
                }
                const formData = new FormData();
                formData.set("paymentMethodId", methodId);
                formData.set("paymentReference", reference);
                formData.set("notes", notes);
                formData.set("proof", proof.file, proof.file.name);
                startTransition(async () => {
                  const result = await reportManualPayment(
                    liquidation.id,
                    formData,
                  );
                  if (result && "error" in result && result.error) {
                    toast.error(result.error);
                    return;
                  }
                  toast.success(result.success);
                  revokeProcessedPreview(proof);
                  setProof(null);
                  setManualOpen(false);
                  setReference("");
                  router.refresh();
                });
              }}
            >
              {pending ? copy.common.loading : copy.liquidations.reportManual}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function JobLinesTable({
  job,
  canSelect,
  selected,
  onToggleGroup,
  onToggleUnit,
}: {
  job: LiquidationJobGroup;
  canSelect: boolean;
  selected: Set<string>;
  onToggleGroup: (group: LiquidationLineGroup, checked: boolean) => void;
  onToggleUnit: (unitId: string, checked: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const jobHref = job.maintenanceRecordId
    ? routes.work(job.maintenanceRecordId)
    : null;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-expanded={open}
              aria-label={
                open ? copy.liquidations.collapseJob : copy.liquidations.expandJob
              }
              onClick={() => setOpen((value) => !value)}
            >
              <CollapseChevron open={open} />
            </button>
          {jobHref ? (
            <Link
              href={jobHref}
              className="truncate text-sm font-medium underline underline-offset-2"
            >
              {job.jobTitle}
            </Link>
          ) : (
            <p className="truncate text-sm font-medium">{job.jobTitle}</p>
          )}
        </div>
        <p className="numeric text-sm font-medium">{formatUsd(job.totalCents)}</p>
      </div>

      {open ? (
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
              {job.lines.map((group) => {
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
                    onToggleGroup={onToggleGroup}
                    onToggleUnit={onToggleUnit}
                  />
                );
              })}
            </TableBody>
          </Table>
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
  const [open, setOpen] = useState(false);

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
          <div className="flex items-start gap-1.5">
            <button
              type="button"
              className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-expanded={open}
              aria-label={
                open
                  ? copy.liquidations.collapseLine
                  : copy.liquidations.expandLine
              }
              onClick={() => setOpen((value) => !value)}
            >
              <CollapseChevron open={open} />
            </button>
            <div className="grid gap-0.5">
              <p className="font-medium">{group.label}</p>
              {group.brand ? (
                <p className="text-sm text-muted-foreground">{group.brand}</p>
              ) : null}
              {group.notes ? (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                  {group.notes}
                </p>
              ) : null}
            </div>
          </div>
        </TableCell>
        <TableCell className="numeric text-right font-medium">
          {formatUsd(group.totalCents)}
        </TableCell>
      </TableRow>
      {open
        ? group.units.map((unit) => (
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
                <p className="pl-8 text-sm text-muted-foreground">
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
          ))
        : null}
    </>
  );
}
