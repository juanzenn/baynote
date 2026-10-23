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
import { bpsToPercentString, centsToDollarString } from "@/lib/money";
import type { LiquidationPaymentPlanDetail } from "@/lib/payment-plans";
import { routes } from "@/lib/routes";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

type DraftRow = { dueOn: string; percent: string };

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
  const [rows, setRows] = useState<DraftRow[]>([
    { dueOn: "", percent: "50" },
    { dueOn: "", percent: "50" },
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
              const result = await createPaymentPlan(liquidationId, {
                installments: rows,
              });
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
              onClick={() =>
                setRows((prev) => [...prev, { dueOn: "", percent: "" }])
              }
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
        <DialogContent>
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
                  const result = await reportFullPlanPayment(
                    liquidationId,
                    formData,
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
        <DialogContent>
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
                startTransition(async () => {
                  const result = await reportInstallmentPayment(
                    reportInstallmentId,
                    formData,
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
      <ImagePicker
        label={copy.liquidations.public.proof}
        value={proof}
        onChange={setProof}
        disabled={pending}
      />
    </div>
  );
}
