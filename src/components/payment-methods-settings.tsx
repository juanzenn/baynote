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
import { upsertWorkshopPaymentMethods } from "@/lib/actions/payment-methods";
import { copy } from "@/lib/copy";
import type {
  PaymentMethodKind,
  WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import {
  paymentMethodsBatchSchema,
  type PaymentMethodsBatchValues,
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

function toFormValues(
  methods: WorkshopPaymentMethodRow[],
): PaymentMethodsBatchValues {
  return {
    methods: methods.map((method) => ({
      kind: method.kind,
      enabled: method.enabled,
      banco: method.banco ?? "",
      telefono: method.telefono ?? "",
      cedula: method.cedula ?? "",
      numeroCuenta: method.numeroCuenta ?? "",
      email: method.email ?? "",
      binanceId: method.binanceId ?? "",
    })),
  };
}

export function PaymentMethodsSettings({
  index,
  methods,
}: {
  index: string;
  methods: WorkshopPaymentMethodRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<PaymentMethodsBatchValues>({
    resolver: zodResolver(paymentMethodsBatchSchema),
    defaultValues: toFormValues(methods),
  });

  return (
    <SettingsSection index={index} title={copy.paymentMethods.title}>
      <p className="mb-4 text-sm text-muted-foreground">
        {copy.paymentMethods.hint}
      </p>
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          startTransition(async () => {
            const result = await upsertWorkshopPaymentMethods(values);
            if (result && "error" in result && result.error) {
              toast.error(result.error);
              return;
            }
            toast.success(result.success);
            router.refresh();
          });
        })}
      >
        {methods.map((method, indexInForm) => {
          const kind = method.kind as PaymentMethodKind;
          const errors = form.formState.errors.methods?.[indexInForm];

          return (
            <div
              key={kind}
              className="grid gap-3 border border-border p-4"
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
                    checked={form.watch(`methods.${indexInForm}.enabled`)}
                    onChange={(event) =>
                      form.setValue(
                        `methods.${indexInForm}.enabled`,
                        event.target.checked,
                        { shouldDirty: true },
                      )
                    }
                  />
                  {copy.paymentMethods.enabled}
                </label>
              </div>

              <input
                type="hidden"
                {...form.register(`methods.${indexInForm}.kind`)}
              />

              {kind === "pago_movil" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    id={`${kind}-banco`}
                    label={copy.paymentMethods.banco}
                    error={errors?.banco?.message}
                  >
                    <Input
                      id={`${kind}-banco`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.banco`)}
                    />
                  </Field>
                  <Field
                    id={`${kind}-telefono`}
                    label={copy.paymentMethods.telefono}
                    error={errors?.telefono?.message}
                  >
                    <Input
                      id={`${kind}-telefono`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.telefono`)}
                    />
                  </Field>
                  <Field
                    id={`${kind}-cedula`}
                    label={copy.paymentMethods.cedula}
                    error={errors?.cedula?.message}
                  >
                    <Input
                      id={`${kind}-cedula`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.cedula`)}
                    />
                  </Field>
                </div>
              ) : null}

              {kind === "transferencia" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field
                    id={`${kind}-banco`}
                    label={copy.paymentMethods.banco}
                    error={errors?.banco?.message}
                  >
                    <Input
                      id={`${kind}-banco`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.banco`)}
                    />
                  </Field>
                  <Field
                    id={`${kind}-cedula`}
                    label={copy.paymentMethods.cedula}
                    error={errors?.cedula?.message}
                  >
                    <Input
                      id={`${kind}-cedula`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.cedula`)}
                    />
                  </Field>
                  <Field
                    id={`${kind}-cuenta`}
                    label={copy.paymentMethods.numeroCuenta}
                    error={errors?.numeroCuenta?.message}
                  >
                    <Input
                      id={`${kind}-cuenta`}
                      className={inputClass}
                      {...form.register(`methods.${indexInForm}.numeroCuenta`)}
                    />
                  </Field>
                </div>
              ) : null}

              {kind === "zelle" ? (
                <Field
                  id={`${kind}-email`}
                  label={copy.paymentMethods.email}
                  error={errors?.email?.message}
                >
                  <Input
                    id={`${kind}-email`}
                    type="email"
                    className={inputClass}
                    {...form.register(`methods.${indexInForm}.email`)}
                  />
                </Field>
              ) : null}

              {kind === "binance" ? (
                <Field
                  id={`${kind}-binance`}
                  label={copy.paymentMethods.binanceId}
                  error={errors?.binanceId?.message}
                >
                  <Input
                    id={`${kind}-binance`}
                    className={inputClass}
                    {...form.register(`methods.${indexInForm}.binanceId`)}
                  />
                </Field>
              ) : null}

              {kind === "efectivo" ? (
                <p className="text-sm text-muted-foreground">
                  {copy.paymentMethods.efectivoHint}
                </p>
              ) : null}
            </div>
          );
        })}

        <Button type="submit" className="h-9 w-fit" disabled={pending}>
          {pending ? copy.common.loading : copy.paymentMethods.save}
        </Button>
      </form>
    </SettingsSection>
  );
}
