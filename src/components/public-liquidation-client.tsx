"use client";

import { Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { CollapseChevron } from "@/components/collapse-chevron";
import { ImagePicker } from "@/components/image-picker";
import { LiquidationReceiptActions } from "@/components/liquidation-receipt-actions";
import { PaymentMethodDestinations } from "@/components/payment-method-destinations";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { submitLiquidationPaymentPublic } from "@/lib/actions/public-liquidation";
import {
  buildLiquidationReceiptModel,
  liquidationReceiptAvailable,
} from "@/lib/calculations/liquidation-receipt";
import { groupPublicLiquidationLinesByJob } from "@/lib/calculations/public-liquidation-lines";
import { copy } from "@/lib/copy";
import {
  revokeProcessedPreview,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { centsToDollarString } from "@/lib/money";
import type { PublicSharedLiquidation } from "@/lib/public-liquidation";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function PublicJobSection({
  jobTitle,
  totalCents,
  lines,
}: {
  jobTitle: string;
  totalCents: number;
  lines: PublicSharedLiquidation["lines"];
}) {
  const [open, setOpen] = useState(true);

  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted/50"
        aria-expanded={open}
        aria-label={
          open ? copy.liquidations.collapseJob : copy.liquidations.expandJob
        }
        onClick={() => setOpen((value) => !value)}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CollapseChevron open={open} />
          <span className="text-sm font-medium">{jobTitle}</span>
        </span>
        <span className="numeric shrink-0 text-sm font-medium">
          {formatUsd(totalCents)}
        </span>
      </button>

      {open ? (
        <ul className="grid gap-0 border-t border-border px-1 py-1">
          {lines.map((line) => (
            <li
              key={line.key}
              className="flex items-start justify-between gap-3 px-3 py-2"
            >
              <div className="grid min-w-0 gap-0.5">
                <p className="text-sm text-muted-foreground">{line.label}</p>
                {line.brand ? (
                  <p className="text-xs text-muted-foreground">{line.brand}</p>
                ) : null}
                {line.notes ? (
                  <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                    {line.notes}
                  </p>
                ) : null}
              </div>
              <p className="numeric shrink-0 text-sm text-foreground">
                {formatUsd(line.amountCents)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function statusBanner(status: PublicSharedLiquidation["status"]) {
  if (status === "in_review") {
    return copy.liquidations.public.paidThanks;
  }
  if (status === "completed") {
    return copy.liquidations.public.completed;
  }
  if (status === "cancelled") {
    return copy.liquidations.public.cancelled;
  }
  if (status !== "waiting_on_payment") {
    return copy.liquidations.public.notAccepting;
  }
  return null;
}

export function PublicLiquidationClient({
  liquidation,
}: {
  liquidation: PublicSharedLiquidation;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [methodId, setMethodId] = useState(
    liquidation.paymentMethods[0]?.id ?? "",
  );
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<ProcessedWorkshopImage | null>(null);

  const selectedMethod = useMemo(
    () => liquidation.paymentMethods.find((method) => method.id === methodId),
    [liquidation.paymentMethods, methodId],
  );

  const jobs = useMemo(
    () => groupPublicLiquidationLinesByJob(liquidation.lines),
    [liquidation.lines],
  );

  const total = liquidation.lines.reduce(
    (sum, line) => sum + line.amountCents,
    0,
  );

  const accepting = liquidation.status === "waiting_on_payment";
  const banner = statusBanner(liquidation.status);
  const workshopName =
    liquidation.workshopName?.trim() ||
    copy.liquidations.public.workshopFallback;

  const receiptModel = useMemo(() => {
    if (!liquidationReceiptAvailable(liquidation.status)) {
      return null;
    }
    return buildLiquidationReceiptModel({
      workshopName,
      customerName: liquidation.customerName ?? "—",
      confirmedAt: liquidation.confirmedAt,
      clientSubmittedAt: liquidation.clientSubmittedAt,
      paymentMethodLabel: liquidation.clientPaymentMethodKind
        ? copy.paymentMethods.kinds[liquidation.clientPaymentMethodKind]
        : null,
      paymentReference: liquidation.clientPaymentReference,
      lines: liquidation.lines,
    });
  }, [liquidation, workshopName]);

  return (
    <Card className="mb-6 shadow-sm md:mb-8">
      <CardHeader className="border-b border-border pb-4">
        <p className="section-label">{workshopName}</p>
        <CardTitle className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.liquidations.public.title}
        </CardTitle>
        <CardDescription className="grid gap-1">
          <span className="text-sm text-foreground">
            {liquidation.customerName} ·{" "}
            <span className="numeric font-medium">{formatUsd(total)}</span>
          </span>
          <span>{copy.liquidations.public.hint}</span>
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5 pt-1">
        <div className="grid gap-3">
          {jobs.map((job) => (
            <PublicJobSection
              key={job.key}
              jobTitle={job.jobTitle}
              totalCents={job.totalCents}
              lines={job.lines}
            />
          ))}
        </div>

        {liquidation.paymentPlan ? (
          <div className="grid gap-3 rounded-xl border border-border p-4">
            <p className="text-xs font-bold uppercase tracking-[0.08em]">
              {copy.liquidations.public.planTitle}
            </p>
            <div className="flex flex-wrap gap-4 text-sm">
              <span>
                {copy.liquidations.public.paidToDate}:{" "}
                <span className="numeric font-medium">
                  {formatUsd(liquidation.paymentPlan.paidToDateCents)}
                </span>
              </span>
              <span>
                {copy.liquidations.public.remaining}:{" "}
                <span className="numeric font-medium">
                  {formatUsd(liquidation.paymentPlan.remainingCents)}
                </span>
              </span>
              {liquidation.paymentPlan.nextDueOn ? (
                <span>
                  {copy.liquidations.public.nextDue}:{" "}
                  {liquidation.paymentPlan.nextDueOn}
                </span>
              ) : null}
            </div>
            <ul className="grid gap-2 text-sm">
              {liquidation.paymentPlan.installments.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-2 first:border-t-0 first:pt-0"
                >
                  <span>
                    {copy.liquidations.plan.seq} {row.seq} · {row.dueOn} ·{" "}
                    {copy.liquidations.plan.status[row.status]}
                  </span>
                  <span className="numeric font-medium">
                    {formatUsd(row.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {banner ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
            {banner}
          </p>
        ) : null}

        {receiptModel ? (
          <div className="grid gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em]">
              {copy.liquidations.receipt.documentTitle}
            </p>
            <LiquidationReceiptActions model={receiptModel} />
          </div>
        ) : null}

        {accepting ? (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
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
              formData.set("shareToken", liquidation.shareToken);
              formData.set("paymentMethodId", methodId);
              formData.set("paymentReference", reference);
              formData.set("proof", proof.file, proof.file.name);
              startTransition(async () => {
                const result = await submitLiquidationPaymentPublic(formData);
                if (result && "error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                revokeProcessedPreview(proof);
                setProof(null);
                toast.success(result.success);
                router.refresh();
              });
            }}
          >
            {liquidation.paymentPlan ? (
              <p className="text-sm text-muted-foreground">
                {copy.liquidations.public.payRemainderHint}
              </p>
            ) : null}
            <div className="overflow-hidden rounded-xl border border-border">
              <div className="grid gap-1.5 p-3">
                <Label htmlFor="method">
                  {copy.liquidations.public.method}
                </Label>
                <Select value={methodId} onValueChange={setMethodId}>
                  <SelectTrigger id="method" className="h-10 w-full bg-field">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {liquidation.paymentMethods.map((method) => (
                      <SelectItem key={method.id} value={method.id}>
                        {copy.paymentMethods.kinds[method.kind]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedMethod ? (
                <div className="grid gap-1.5 border-t border-border px-3 py-2.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-1.5 section-label text-foreground">
                    <Wallet className="size-3.5 shrink-0" aria-hidden />
                    {copy.liquidations.public.destinations}
                  </p>
                  <PaymentMethodDestinations method={selectedMethod} />
                </div>
              ) : null}
            </div>

            {selectedMethod?.kind !== "efectivo" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="reference">
                  {copy.liquidations.public.reference}
                </Label>
                <Input
                  id="reference"
                  className="h-10 bg-field"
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

            <Button
              type="submit"
              className="h-10 w-full sm:w-fit"
              disabled={pending}
            >
              {pending
                ? copy.common.loading
                : liquidation.paymentPlan
                  ? copy.liquidations.public.payRemainder
                  : copy.liquidations.public.pay}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
