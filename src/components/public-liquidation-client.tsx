"use client";

import { ChevronDown, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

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
    <section className="overflow-hidden rounded-xl border border-border bg-muted/40">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted/60"
        aria-expanded={open}
        aria-label={
          open ? copy.liquidations.collapseJob : copy.liquidations.expandJob
        }
        onClick={() => setOpen((value) => !value)}
      >
        <span className="flex min-w-0 items-center gap-2">
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open ? "rotate-0" : "-rotate-90",
            )}
            aria-hidden
          />
          <span className="truncate text-sm font-medium">{jobTitle}</span>
        </span>
        <span className="numeric shrink-0 text-sm font-medium">
          {formatUsd(totalCents)}
        </span>
      </button>

      {open ? (
        <ul className="grid gap-0 border-t border-border bg-card px-1 py-1">
          {lines.map((line) => (
            <li
              key={line.key}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <p className="truncate text-sm text-muted-foreground">
                {line.label}
              </p>
              <p className="numeric text-sm text-foreground">
                {formatUsd(line.amountCents)}
              </p>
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
  const workshopName =
    liquidation.workshopName?.trim() ||
    copy.liquidations.public.workshopFallback;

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

        {liquidation.status === "in_review" ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
            {copy.liquidations.public.paidThanks}
          </p>
        ) : null}

        {liquidation.status === "completed" ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
            {copy.liquidations.public.completed}
          </p>
        ) : null}

        {!accepting &&
        liquidation.status !== "in_review" &&
        liquidation.status !== "completed" ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
            {copy.liquidations.public.notAccepting}
          </p>
        ) : null}

        {accepting ? (
          <form
            className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4"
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
            <div className="grid gap-4">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="grid gap-1.5 p-3">
                  <Label htmlFor="method">{copy.liquidations.public.method}</Label>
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
                  <div className="grid gap-1.5 border-t border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
                    <p className="flex items-center gap-1.5 section-label text-foreground">
                      <Wallet className="size-3.5 shrink-0" aria-hidden />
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
                        {copy.paymentMethods.binanceId}:{" "}
                        {selectedMethod.binanceId}
                      </p>
                    ) : null}
                    {selectedMethod.kind === "efectivo" ? (
                      <p>{copy.paymentMethods.efectivoHint}</p>
                    ) : null}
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

              <Button
                type="submit"
                className="h-10 w-full sm:w-fit"
                disabled={pending}
              >
                {pending ? copy.common.loading : copy.liquidations.public.pay}
              </Button>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
