"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { submitLiquidationPaymentPublic } from "@/lib/actions/public-liquidation";
import { groupPublicLiquidationLinesByJob } from "@/lib/calculations/public-liquidation-lines";
import { copy } from "@/lib/copy";
import type { PublicSharedLiquidation } from "@/lib/public-liquidation";
import { centsToDollarString } from "@/lib/money";
import { cn } from "@/lib/utils";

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
    <section className="grid gap-2">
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
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                open ? "rotate-0" : "-rotate-90",
              )}
              aria-hidden
            />
          </button>
          <p className="truncate text-sm font-medium">{jobTitle}</p>
        </div>
        <p className="numeric text-sm font-medium">{formatUsd(totalCents)}</p>
      </div>

      {open ? (
        <ul className="grid gap-2 border border-border p-2">
          {lines.map((line) => (
            <li
              key={line.key}
              className="flex items-center justify-between gap-3 px-2 py-1.5"
            >
              <p className="truncate text-sm">{line.label}</p>
              <p className="numeric text-sm">{formatUsd(line.amountCents)}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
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

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="section-label">
          {liquidation.workshopName?.trim() ||
            copy.liquidations.public.workshopFallback}
        </p>
        <h1 className="font-display text-2xl uppercase tracking-[0.06em]">
          {copy.liquidations.public.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {liquidation.customerName} · {formatUsd(total)}
        </p>
        <p className="text-sm text-muted-foreground">
          {copy.liquidations.public.hint}
        </p>
      </div>

      <div className="grid gap-4">
        {jobs.map((job) => (
          <PublicJobSection
            key={job.key}
            jobTitle={job.jobTitle}
            totalCents={job.totalCents}
            lines={job.lines}
          />
        ))}
      </div>

      {liquidation.status === "in_review" ? (
        <p className="border border-border p-4 text-sm">
          {copy.liquidations.public.paidThanks}
        </p>
      ) : null}

      {liquidation.status === "completed" ? (
        <p className="border border-border p-4 text-sm">
          {copy.liquidations.public.completed}
        </p>
      ) : null}

      {!accepting &&
      liquidation.status !== "in_review" &&
      liquidation.status !== "completed" ? (
        <p className="border border-border p-4 text-sm">
          {copy.liquidations.public.notAccepting}
        </p>
      ) : null}

      {accepting ? (
        <form
          className="grid gap-4 border border-border p-4"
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
            startTransition(async () => {
              const result = await submitLiquidationPaymentPublic(
                liquidation.shareToken,
                {
                  paymentMethodId: methodId,
                  paymentReference: reference,
                },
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
          <div className="grid gap-1.5">
            <Label htmlFor="method">{copy.liquidations.public.method}</Label>
            <select
              id="method"
              className="h-10 border border-border bg-background px-3 text-sm"
              value={methodId}
              onChange={(event) => setMethodId(event.target.value)}
            >
              {liquidation.paymentMethods.map((method) => (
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
              {selectedMethod.banco ? (
                <p>
                  {copy.paymentMethods.banco}: {selectedMethod.banco}
                </p>
              ) : null}
              {selectedMethod.telefono ? (
                <p>
                  {copy.paymentMethods.telefono}: {selectedMethod.telefono}
                </p>
              ) : null}
              {selectedMethod.cedula ? (
                <p>
                  {copy.paymentMethods.cedula}: {selectedMethod.cedula}
                </p>
              ) : null}
              {selectedMethod.numeroCuenta ? (
                <p>
                  {copy.paymentMethods.numeroCuenta}:{" "}
                  {selectedMethod.numeroCuenta}
                </p>
              ) : null}
              {selectedMethod.email ? (
                <p>
                  {copy.paymentMethods.email}: {selectedMethod.email}
                </p>
              ) : null}
              {selectedMethod.binanceId ? (
                <p>
                  {copy.paymentMethods.binanceId}: {selectedMethod.binanceId}
                </p>
              ) : null}
              {selectedMethod.kind === "efectivo" ? (
                <p>{copy.paymentMethods.efectivoHint}</p>
              ) : null}
            </div>
          ) : null}

          {selectedMethod?.kind !== "efectivo" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="reference">
                {copy.liquidations.public.reference}
              </Label>
              <Input
                id="reference"
                className="h-10"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder={copy.liquidations.public.referenceHint}
              />
            </div>
          ) : null}

          <Button type="submit" className="h-9 w-fit" disabled={pending}>
            {pending ? copy.common.loading : copy.liquidations.public.pay}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
