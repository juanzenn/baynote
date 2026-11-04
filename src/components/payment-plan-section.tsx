"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  confirmInstallmentPayment,
  createPaymentPlan,
  reportFullPlanPayment,
  reportInstallmentPayment,
  returnInstallmentToWaiting,
} from "@/lib/actions/payment-plans";
import { ImagePicker } from "@/components/image-picker";
import { PaymentMethodDestinations } from "@/components/payment-method-destinations";
import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import type { WorkshopPaymentMethodRow } from "@/lib/economics-types";
import {
  revokeProcessedPreview,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { catchActionError } from "@/lib/images/safe-upload";
import {
  bpsToPercentString,
  centsToDollarString,
  dollarsToCents,
} from "@/lib/money";
import type { LiquidationPaymentPlanDetail } from "@/lib/payment-plans";
import { routes } from "@/lib/routes";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

type PlanMode = "percent" | "amount";
type DraftRow = { dueOn: string; percent: string; amount: string };

function emptyRow(defaults?: Partial<DraftRow>): DraftRow {
  return {
    dueOn: defaults?.dueOn ?? "",
    percent: defaults?.percent ?? "",
    amount: defaults?.amount ?? "",
  };
}

export function PaymentPlanSection({
  liquidationId,
  liquidationStatus,
  orderTotalCents,
  plan,
  isOwner,
  paymentMethods,
}: {
  liquidationId: string;
  liquidationStatus: string;
  orderTotalCents: number;
  plan: LiquidationPaymentPlanDetail | null;
  isOwner: boolean;
  paymentMethods: WorkshopPaymentMethodRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<PlanMode>("percent");
  const [rows, setRows] = useState<DraftRow[]>([
    emptyRow({ percent: "50" }),
    emptyRow({ percent: "50" }),
  ]);
  const [fullOpen, setFullOpen] = useState(false);
  const [reportInstallmentId, setReportInstallmentId] = useState<string | null>(
    null,
  );
  const [methodId, setMethodId] = useState(paymentMethods[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [proof, setProof] = useState<ProcessedWorkshopImage | null>(null);

  const selectedMethod = useMemo(
    () => paymentMethods.find((method) => method.id === methodId),
    [paymentMethods, methodId],
  );

  const amountSumCents = useMemo(() => {
    if (mode !== "amount") {
      return 0;
    }
    return rows.reduce((sum, row) => {
      const cents = dollarsToCents(row.amount);
      return sum + (cents != null && cents > 0 ? cents : 0);
    }, 0);
  }, [mode, rows]);

  const amountRemainingCents = orderTotalCents - amountSumCents;

  const canCreate =
    isOwner &&
    !plan &&
    liquidationStatus === "waiting_on_payment" &&
    orderTotalCents > 0;

  function resetClaimForm() {
    setReference("");
    setNotes("");
    if (proof) {
      revokeProcessedPreview(proof);
      setProof(null);
    }
  }

  function switchMode(next: PlanMode) {
    setMode(next);
    if (next === "percent") {
      setRows([emptyRow({ percent: "50" }), emptyRow({ percent: "50" })]);
    } else {
      setRows([emptyRow(), emptyRow()]);
    }
  }

  if (!plan && !canCreate) {
    if (!isOwner && liquidationStatus === "waiting_on_payment") {
      return (
        <div className="grid gap-2 border border-border p-4">
          <p className="text-xs font-bold uppercase tracking-[0.08em]">
            {copy.liquidations.plan.title}
          </p>
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.plan.empty}
          </p>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="grid gap-3 border border-border p-4">
      <div className="grid gap-1">
        <p className="text-xs font-bold uppercase tracking-[0.08em]">
          {copy.liquidations.plan.title}
        </p>
        <p className="text-sm text-muted-foreground">
          {copy.liquidations.plan.hint}
        </p>
      </div>

      {plan ? (
        <>
          <div className="flex flex-wrap gap-4 text-sm">
            <span>
              {copy.liquidations.plan.paidToDate}:{" "}
              <span className="numeric font-medium">
                {formatUsd(plan.paidToDateCents)}
              </span>
            </span>
            <span>
              {copy.liquidations.plan.remaining}:{" "}
              <span className="numeric font-medium">
                {formatUsd(plan.remainingCents)}
              </span>
            </span>
            {plan.nextDueOn ? (
              <span>
                {copy.liquidations.plan.nextDue}: {plan.nextDueOn}
              </span>
            ) : null}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.liquidations.plan.seq}</TableHead>
                <TableHead>{copy.liquidations.plan.dueOn}</TableHead>
                <TableHead>{copy.liquidations.plan.percent}</TableHead>
                <TableHead>{copy.liquidations.plan.amount}</TableHead>
                <TableHead>{copy.liquidations.plan.columnStatus}</TableHead>
                <TableHead>{copy.liquidations.plan.columnReference}</TableHead>
                <TableHead>{copy.liquidations.plan.columnProof}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.installments.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.seq}</TableCell>
                  <TableCell>{row.dueOn}</TableCell>
                  <TableCell className="numeric">
                    {bpsToPercentString(row.percentBps)}
                    {copy.liquidations.plan.percentSuffix}
                  </TableCell>
                  <TableCell className="numeric">
                    {formatUsd(row.amountCents)}
                  </TableCell>
                  <TableCell>
                    {copy.liquidations.plan.status[row.status]}
                  </TableCell>
                  <TableCell>
                    {row.clientPaymentReference || "—"}
                  </TableCell>
                  <TableCell>
                    {row.clientPaymentProofUrl ? (
                      <a
                        href={row.clientPaymentProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm underline underline-offset-2"
                      >
                        {copy.liquidations.plan.viewProof}
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${window.location.origin}${routes.publicLiquidationInstallment(row.shareToken)}`,
                            );
                            toast.success(copy.liquidations.plan.linkCopied);
                          } catch {
                            toast.error(copy.liquidations.copyFailed);
                          }
                        }}
                      >
                        {copy.liquidations.plan.shareLink}
                      </Button>
                      {isOwner && row.status === "in_review" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8"
                            disabled={pending}
                            onClick={() => {
                              startTransition(async () => {
                                const result = await confirmInstallmentPayment(
                                  row.id,
                                  {},
                                );
                                if (result && "error" in result && result.error) {
                                  toast.error(result.error);
                                  return;
                                }
                                toast.success(
                                  result && "success" in result
                                    ? result.success
                                    : copy.liquidations.plan.confirmedInstallment,
                                );
                                router.refresh();
                              });
                            }}
                          >
                            {copy.liquidations.plan.confirmInstallment}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8"
                            disabled={pending}
                            onClick={() => {
                              startTransition(async () => {
                                const result = await returnInstallmentToWaiting(
                                  row.id,
                                );
                                if (result && "error" in result && result.error) {
                                  toast.error(result.error);
                                  return;
                                }
                                toast.success(
                                  result && "success" in result
                                    ? result.success
                                    : copy.liquidations.plan.returnedInstallment,
                                );
                                router.refresh();
                              });
                            }}
                          >
                            {copy.liquidations.plan.returnInstallment}
                          </Button>
                        </>
                      ) : null}
                      {isOwner &&
                      row.status === "waiting_on_payment" &&
                      paymentMethods.length > 0 ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8"
                          onClick={() => {
                            resetClaimForm();
                            setReportInstallmentId(row.id);
                          }}
                        >
                          {copy.liquidations.plan.reportInstallment}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {plan.installments.some((row) => row.clientPaymentProofUrl) ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.installments
                .filter((row) => row.clientPaymentProofUrl)
                .map((row) => (
                  <figure key={`proof-${row.id}`} className="grid gap-1.5">
                    <figcaption className="text-xs text-muted-foreground">
                      {copy.liquidations.plan.seq} {row.seq} ·{" "}
                      {copy.liquidations.plan.columnProof}
                    </figcaption>
                    {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URLs */}
                    <img
                      src={row.clientPaymentProofUrl!}
                      alt={`${copy.liquidations.plan.columnProof} ${row.seq}`}
                      className="max-h-48 w-full border border-border object-contain bg-muted/40"
                    />
                  </figure>
                ))}
            </div>
          ) : null}

          {isOwner &&
          plan.status === "active" &&
          liquidationStatus === "waiting_on_payment" &&
          paymentMethods.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-10 w-fit"
              onClick={() => {
                resetClaimForm();
                setFullOpen(true);
              }}
            >
              {copy.liquidations.plan.reportFull}
            </Button>
          ) : null}
        </>
      ) : null}

      {canCreate ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            startTransition(async () => {
              const payload =
                mode === "percent"
                  ? {
                      mode: "percent" as const,
                      installments: rows.map((row) => ({
                        dueOn: row.dueOn,
                        percent: row.percent,
                      })),
                    }
                  : {
                      mode: "amount" as const,
                      installments: rows.map((row) => ({
                        dueOn: row.dueOn,
                        amount: row.amount,
                      })),
                    };
              const result = await createPaymentPlan(liquidationId, payload);
              if (result && "error" in result && result.error) {
                toast.error(result.error);
                return;
              }
              toast.success(
                result && "success" in result
                  ? result.success
                  : copy.liquidations.plan.created,
              );
              router.refresh();
            });
          }}
        >
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={mode === "percent" ? "default" : "outline"}
              className="h-10"
              onClick={() => switchMode("percent")}
            >
              {copy.liquidations.plan.modePercent}
            </Button>
            <Button
              type="button"
              variant={mode === "amount" ? "default" : "outline"}
              className="h-10"
              onClick={() => switchMode("amount")}
            >
              {copy.liquidations.plan.modeAmount}
            </Button>
          </div>

          {mode === "amount" ? (
            <div className="flex flex-wrap gap-4 text-sm">
              <span>
                {copy.liquidations.plan.orderTotal}:{" "}
                <span className="numeric font-medium">
                  {formatUsd(orderTotalCents)}
                </span>
              </span>
              <span>
                {copy.liquidations.plan.amountAllocated}:{" "}
                <span className="numeric font-medium">
                  {formatUsd(amountSumCents)}
                </span>
              </span>
              <span>
                {copy.liquidations.plan.amountRemaining}:{" "}
                <span className="numeric font-medium">
                  {formatUsd(amountRemainingCents)}
                </span>
              </span>
            </div>
          ) : null}

          <div className="grid gap-2">
            {rows.map((row, index) => (
              <div
                key={index}
                className="grid gap-2 sm:grid-cols-[1fr_8rem_auto] sm:items-end"
              >
                <div className="grid gap-1.5">
                  <Label htmlFor={`due-${index}`}>
                    {copy.liquidations.plan.dueOn}
                  </Label>
                  <Input
                    id={`due-${index}`}
                    type="date"
                    className="h-10 bg-field"
                    value={row.dueOn}
                    onChange={(event) => {
                      const value = event.target.value;
                      setRows((prev) =>
                        prev.map((item, i) =>
                          i === index ? { ...item, dueOn: value } : item,
                        ),
                      );
                    }}
                    required
                  />
                </div>
                {mode === "percent" ? (
                  <div className="grid gap-1.5">
                    <Label htmlFor={`pct-${index}`}>
                      {copy.liquidations.plan.percent}
                    </Label>
                    <Input
                      id={`pct-${index}`}
                      className="h-10 bg-field"
                      inputMode="decimal"
                      value={row.percent}
                      onChange={(event) => {
                        const value = event.target.value;
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, percent: value } : item,
                          ),
                        );
                      }}
                      required
                    />
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label htmlFor={`amt-${index}`}>
                      {copy.liquidations.plan.amount}
                    </Label>
                    <Input
                      id={`amt-${index}`}
                      className="h-10 bg-field"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={row.amount}
                      onChange={(event) => {
                        const value = event.target.value;
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === index ? { ...item, amount: value } : item,
                          ),
                        );
                      }}
                      required
                    />
                  </div>
                )}
                {rows.length > 2 ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    onClick={() =>
                      setRows((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    {copy.liquidations.plan.removeRow}
                  </Button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
            >
              {copy.liquidations.plan.addRow}
            </Button>
            <Button type="submit" className="h-10" disabled={pending}>
              {pending ? copy.common.loading : copy.liquidations.plan.create}
            </Button>
          </div>
        </form>
      ) : null}

      <Dialog
        open={fullOpen}
        onOpenChange={(open) => {
          setFullOpen(open);
          if (!open) {
            resetClaimForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.liquidations.plan.reportFull}</DialogTitle>
            <DialogDescription>
              {copy.liquidations.plan.reportFullHint}
            </DialogDescription>
          </DialogHeader>
          <PaymentClaimFields
            methodId={methodId}
            setMethodId={setMethodId}
            reference={reference}
            setReference={setReference}
            notes={notes}
            setNotes={setNotes}
            proof={proof}
            setProof={setProof}
            paymentMethods={paymentMethods}
            selectedMethod={selectedMethod}
            pending={pending}
          />
          <DialogFooter>
            <Button
              type="button"
              disabled={pending}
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
                  const result = await catchActionError(
                    () => reportFullPlanPayment(liquidationId, formData),
                    copy.liquidations.public.errors.proof,
                  );
                  if (result && "error" in result && result.error) {
                    toast.error(result.error);
                    return;
                  }
                  revokeProcessedPreview(proof);
                  setProof(null);
                  setFullOpen(false);
                  toast.success(
                    result && "success" in result
                      ? result.success
                      : copy.liquidations.plan.reportedFull,
                  );
                  router.refresh();
                });
              }}
            >
              {pending ? copy.common.loading : copy.liquidations.plan.reportFull}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={reportInstallmentId != null}
        onOpenChange={(open) => {
          if (!open) {
            setReportInstallmentId(null);
            resetClaimForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {copy.liquidations.plan.reportInstallment}
            </DialogTitle>
          </DialogHeader>
          <PaymentClaimFields
            methodId={methodId}
            setMethodId={setMethodId}
            reference={reference}
            setReference={setReference}
            notes={notes}
            setNotes={setNotes}
            proof={proof}
            setProof={setProof}
            paymentMethods={paymentMethods}
            selectedMethod={selectedMethod}
            pending={pending}
          />
          <DialogFooter>
            <Button
              type="button"
              disabled={pending || !reportInstallmentId}
              onClick={() => {
                if (!reportInstallmentId) {
                  return;
                }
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
                const installmentId = reportInstallmentId;
                startTransition(async () => {
                  const result = await catchActionError(
                    () => reportInstallmentPayment(installmentId, formData),
                    copy.liquidations.public.errors.proof,
                  );
                  if (result && "error" in result && result.error) {
                    toast.error(result.error);
                    return;
                  }
                  revokeProcessedPreview(proof);
                  setProof(null);
                  setReportInstallmentId(null);
                  toast.success(
                    result && "success" in result
                      ? result.success
                      : copy.liquidations.plan.reportedInstallment,
                  );
                  router.refresh();
                });
              }}
            >
              {pending
                ? copy.common.loading
                : copy.liquidations.plan.reportInstallment}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaymentClaimFields({
  methodId,
  setMethodId,
  reference,
  setReference,
  notes,
  setNotes,
  proof,
  setProof,
  paymentMethods,
  selectedMethod,
  pending,
}: {
  methodId: string;
  setMethodId: (value: string) => void;
  reference: string;
  setReference: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
  proof: ProcessedWorkshopImage | null;
  setProof: (value: ProcessedWorkshopImage | null) => void;
  paymentMethods: WorkshopPaymentMethodRow[];
  selectedMethod: WorkshopPaymentMethodRow | undefined;
  pending: boolean;
}) {
  return (
    <div className="grid gap-3 py-2">
      <div className="grid gap-1.5">
        <Label htmlFor="plan-method">{copy.liquidations.public.method}</Label>
        <Select value={methodId} onValueChange={setMethodId}>
          <SelectTrigger id="plan-method" className="h-10 w-full bg-field">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {paymentMethods.map((method) => (
              <SelectItem key={method.id} value={method.id}>
                {copy.paymentMethods.kinds[method.kind]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {selectedMethod ? (
        <div className="grid gap-1 text-sm text-muted-foreground">
          <PaymentMethodDestinations method={selectedMethod} />
        </div>
      ) : null}
      {selectedMethod?.kind !== "efectivo" ? (
        <div className="grid gap-1.5">
          <Label htmlFor="plan-ref">{copy.liquidations.public.reference}</Label>
          <Input
            id="plan-ref"
            className="h-10 bg-field"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </div>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor="plan-notes">{copy.liquidations.notes}</Label>
        <Input
          id="plan-notes"
          className="h-10 bg-field"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={copy.liquidations.notesPlaceholder}
        />
      </div>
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
    </div>
  );
}
