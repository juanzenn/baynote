"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { upsertWorkshopPaymentMethod } from "@/lib/actions/payment-methods";
import { copy } from "@/lib/copy";
import type {
  PaymentMethodKind,
  WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import {
  paymentMethodFormSchema,
  type PaymentMethodFormValues,
} from "@/lib/validations/payment-methods";

const inputClass = "h-10 text-base";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <InlineError>{error}</InlineError>
    </div>
  );
}

function MethodForm({ method }: { method: WorkshopPaymentMethodRow }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<PaymentMethodFormValues>({
    resolver: zodResolver(paymentMethodFormSchema),
    defaultValues: {
      kind: method.kind,
      enabled: method.enabled,
      banco: method.banco ?? "",
      telefono: method.telefono ?? "",
      cedula: method.cedula ?? "",
      numeroCuenta: method.numeroCuenta ?? "",
      email: method.email ?? "",
      binanceId: method.binanceId ?? "",
    },
  });

  const kind = method.kind;

  return (
    <form
      className="grid gap-3 border border-border p-4"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = await upsertWorkshopPaymentMethod(values);
          if (result && "error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(result.success);
          router.refresh();
        });
      })}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold uppercase tracking-[0.08em]">
          {copy.paymentMethods.kinds[kind]}
        </p>
        <label
          htmlFor={`${kind}-enabled`}
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]"
        >
          <input
            id={`${kind}-enabled`}
            type="checkbox"
            className="size-4 border border-border"
            checked={form.watch("enabled")}
            onChange={(event) =>
              form.setValue("enabled", event.target.checked, {
                shouldDirty: true,
              })
            }
          />
          {copy.paymentMethods.enabled}
        </label>
      </div>

      {kind === "pago_movil" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            id={`${kind}-banco`}
            label={copy.paymentMethods.banco}
            error={form.formState.errors.banco?.message}
          >
            <Input
              id={`${kind}-banco`}
              className={inputClass}
              {...form.register("banco")}
            />
          </Field>
          <Field
            id={`${kind}-telefono`}
            label={copy.paymentMethods.telefono}
            error={form.formState.errors.telefono?.message}
          >
            <Input
              id={`${kind}-telefono`}
              className={inputClass}
              {...form.register("telefono")}
            />
          </Field>
          <Field
            id={`${kind}-cedula`}
            label={copy.paymentMethods.cedula}
            error={form.formState.errors.cedula?.message}
          >
            <Input
              id={`${kind}-cedula`}
              className={inputClass}
              {...form.register("cedula")}
            />
          </Field>
        </div>
      ) : null}

      {kind === "transferencia" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            id={`${kind}-banco`}
            label={copy.paymentMethods.banco}
            error={form.formState.errors.banco?.message}
          >
            <Input
              id={`${kind}-banco`}
              className={inputClass}
              {...form.register("banco")}
            />
          </Field>
          <Field
            id={`${kind}-cedula`}
            label={copy.paymentMethods.cedula}
            error={form.formState.errors.cedula?.message}
          >
            <Input
              id={`${kind}-cedula`}
              className={inputClass}
              {...form.register("cedula")}
            />
          </Field>
          <Field
            id={`${kind}-cuenta`}
            label={copy.paymentMethods.numeroCuenta}
            error={form.formState.errors.numeroCuenta?.message}
          >
            <Input
              id={`${kind}-cuenta`}
              className={inputClass}
              {...form.register("numeroCuenta")}
            />
          </Field>
        </div>
      ) : null}

      {kind === "zelle" ? (
        <Field
          id={`${kind}-email`}
          label={copy.paymentMethods.email}
          error={form.formState.errors.email?.message}
        >
          <Input
            id={`${kind}-email`}
            type="email"
            className={inputClass}
            {...form.register("email")}
          />
        </Field>
      ) : null}

      {kind === "binance" ? (
        <Field
          id={`${kind}-binance`}
          label={copy.paymentMethods.binanceId}
          error={form.formState.errors.binanceId?.message}
        >
          <Input
            id={`${kind}-binance`}
            className={inputClass}
            {...form.register("binanceId")}
          />
        </Field>
      ) : null}

      {kind === "efectivo" ? (
        <p className="text-sm text-muted-foreground">
          {copy.paymentMethods.efectivoHint}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? copy.common.loading : copy.paymentMethods.save}
      </Button>
    </form>
  );
}

export function PaymentMethodsSettings({
  index,
  methods,
}: {
  index: string;
  methods: WorkshopPaymentMethodRow[];
}) {
  return (
    <SettingsSection index={index} title={copy.paymentMethods.title}>
      <p className="mb-4 text-sm text-muted-foreground">
        {copy.paymentMethods.hint}
      </p>
      <div className="grid gap-4">
        {methods.map((method) => (
          <MethodForm key={method.kind as PaymentMethodKind} method={method} />
        ))}
      </div>
    </SettingsSection>
  );
}
