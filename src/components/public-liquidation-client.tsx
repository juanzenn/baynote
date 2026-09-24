"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { submitLiquidationPaymentPublic } from "@/lib/actions/public-liquidation";
import { copy } from "@/lib/copy";
import type { PublicSharedLiquidation } from "@/lib/public-liquidation";
import { centsToDollarString } from "@/lib/money";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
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

      <div className="grid gap-5">
        {(["part", "labor"] as const).map((group) => {
          const lines = liquidation.lines.filter((line) => line.group === group);
          if (lines.length === 0) return null;
          return (
            <section key={group} className="grid gap-2">
              <p className="section-label">
                {group === "part"
                  ? copy.liquidations.public.partsSection
                  : copy.liquidations.public.laborSection}
              </p>
              <ul className="grid gap-2">
                {lines.map((line) => (
                  <li
                    key={line.key}
                    className="flex items-center justify-between gap-3 border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{line.label}</p>
                      {line.jobTitle.trim() !== "" &&
                      line.jobTitle !== line.label ? (
                        <p className="text-xs text-muted-foreground">
                          {line.jobTitle}
                        </p>
                      ) : null}
                    </div>
                    <p className="numeric text-sm">
                      {formatUsd(line.amountCents)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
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
