"use client";

import { Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { ImagePicker } from "@/components/image-picker";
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
import { submitInstallmentPaymentPublic } from "@/lib/actions/public-liquidation-installment";
import { copy } from "@/lib/copy";
import {
  revokeProcessedPreview,
  type ProcessedWorkshopImage,
} from "@/lib/images/process";
import { centsToDollarString } from "@/lib/money";
import type { PublicSharedInstallment } from "@/lib/public-liquidation-installment";

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

export function PublicInstallmentClient({
  installment,
}: {
  installment: PublicSharedInstallment;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [methodId, setMethodId] = useState(
    installment.paymentMethods[0]?.id ?? "",
  );
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<ProcessedWorkshopImage | null>(null);

  const selectedMethod = useMemo(
    () => installment.paymentMethods.find((method) => method.id === methodId),
    [installment.paymentMethods, methodId],
  );

  const accepting = installment.status === "waiting_on_payment";
  const workshopName =
    installment.workshopName?.trim() ||
    copy.liquidations.public.workshopFallback;

  let banner: string | null = null;
  if (installment.status === "in_review") {
    banner = copy.liquidations.public.installmentInReview;
  } else if (installment.status === "paid") {
    banner = copy.liquidations.public.installmentPaid;
  } else if (installment.status === "cancelled") {
    banner = copy.liquidations.public.installmentCancelled;
  } else if (!accepting) {
    banner = copy.liquidations.public.notAccepting;
  }

  return (
    <Card className="mb-6 shadow-sm md:mb-8">
      <CardHeader className="border-b border-border pb-4">
        <p className="section-label">{workshopName}</p>
        <CardTitle className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.liquidations.public.installmentTitle}
        </CardTitle>
        <CardDescription className="grid gap-1">
          <span className="text-sm text-foreground">
            {installment.customerName} ·{" "}
            {copy.liquidations.plan.seq} {installment.seq}
          </span>
          <span>{copy.liquidations.public.installmentHint}</span>
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5 pt-1">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground">
              {copy.liquidations.public.installmentAmount}
            </dt>
            <dd className="numeric text-lg font-medium">
              {formatUsd(installment.amountCents)}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground">
              {copy.liquidations.public.paidToDate}
            </dt>
            <dd className="numeric font-medium">
              {formatUsd(installment.paidToDateCents)}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground">
              {copy.liquidations.public.remaining}
            </dt>
            <dd className="numeric font-medium">
              {formatUsd(installment.remainingCents)}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground">
              {copy.liquidations.public.nextDue}
            </dt>
            <dd>{installment.nextDueOn ?? "—"}</dd>
          </div>
        </dl>

        {banner ? (
          <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
            {banner}
          </p>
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
              formData.set("shareToken", installment.shareToken);
              formData.set("paymentMethodId", methodId);
              formData.set("paymentReference", reference);
              formData.set("proof", proof.file, proof.file.name);
              startTransition(async () => {
                const result = await submitInstallmentPaymentPublic(formData);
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
            <div className="overflow-hidden rounded-xl border border-border">
              <div className="grid gap-1.5 p-3">
                <Label htmlFor="inst-method">
                  {copy.liquidations.public.method}
                </Label>
                <Select value={methodId} onValueChange={setMethodId}>
                  <SelectTrigger id="inst-method" className="h-10 w-full bg-field">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {installment.paymentMethods.map((method) => (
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
                <Label htmlFor="inst-ref">
                  {copy.liquidations.public.reference}
                </Label>
                <Input
                  id="inst-ref"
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
              {pending ? copy.common.loading : copy.liquidations.public.pay}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
