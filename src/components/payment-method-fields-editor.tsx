"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/lib/copy";
import type { PaymentMethodKind } from "@/lib/economics-types";
import type { PaymentMethodFormValues } from "@/lib/validations/payment-methods";

const inputClass = "h-10 text-base";

type MethodsBagShape = { methods: PaymentMethodFormValues[] };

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

/**
 * Shared destination field editor (Pago Móvil / Transferencia / …).
 * Accepts any RHF form whose values include `methods`.
 */
export function PaymentMethodFieldsEditor({
  form,
  idPrefix = "method",
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturn<any>;
  idPrefix?: string;
}) {
  const typed = form as UseFormReturn<MethodsBagShape>;
  const methods = typed.watch("methods") ?? [];
  const errors = typed.formState.errors.methods;

  return (
    <div className="grid gap-4">
      {methods.map((method, indexInForm) => {
        const kind = method.kind as PaymentMethodKind;
        const fieldErrors = Array.isArray(errors) ? errors[indexInForm] : undefined;

        return (
          <div
            key={`${kind}-${indexInForm}`}
            className="grid gap-3 border border-border p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold uppercase tracking-[0.08em]">
                {copy.paymentMethods.kinds[kind]}
              </p>
              <label
                htmlFor={`${idPrefix}-${kind}-enabled`}
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]"
              >
                <input
                  id={`${idPrefix}-${kind}-enabled`}
                  type="checkbox"
                  className="size-4 border border-border"
                  checked={Boolean(typed.watch(`methods.${indexInForm}.enabled`))}
                  onChange={(event) =>
                    typed.setValue(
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
              {...typed.register(`methods.${indexInForm}.kind`)}
            />

            {kind === "pago_movil" ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  id={`${idPrefix}-${kind}-banco`}
                  label={copy.paymentMethods.banco}
                  error={fieldErrors?.banco?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-banco`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.banco`)}
                  />
                </Field>
                <Field
                  id={`${idPrefix}-${kind}-telefono`}
                  label={copy.paymentMethods.telefono}
                  error={fieldErrors?.telefono?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-telefono`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.telefono`)}
                  />
                </Field>
                <Field
                  id={`${idPrefix}-${kind}-cedula`}
                  label={copy.paymentMethods.cedula}
                  error={fieldErrors?.cedula?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-cedula`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.cedula`)}
                  />
                </Field>
              </div>
            ) : null}

            {kind === "transferencia" ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  id={`${idPrefix}-${kind}-banco`}
                  label={copy.paymentMethods.banco}
                  error={fieldErrors?.banco?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-banco`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.banco`)}
                  />
                </Field>
                <Field
                  id={`${idPrefix}-${kind}-cedula`}
                  label={copy.paymentMethods.cedula}
                  error={fieldErrors?.cedula?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-cedula`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.cedula`)}
                  />
                </Field>
                <Field
                  id={`${idPrefix}-${kind}-cuenta`}
                  label={copy.paymentMethods.numeroCuenta}
                  error={fieldErrors?.numeroCuenta?.message}
                >
                  <Input
                    id={`${idPrefix}-${kind}-cuenta`}
                    className={inputClass}
                    {...typed.register(`methods.${indexInForm}.numeroCuenta`)}
                  />
                </Field>
              </div>
            ) : null}

            {kind === "zelle" ? (
              <Field
                id={`${idPrefix}-${kind}-email`}
                label={copy.paymentMethods.email}
                error={fieldErrors?.email?.message}
              >
                <Input
                  id={`${idPrefix}-${kind}-email`}
                  type="email"
                  className={inputClass}
                  {...typed.register(`methods.${indexInForm}.email`)}
                />
              </Field>
            ) : null}

            {kind === "binance" ? (
              <Field
                id={`${idPrefix}-${kind}-binance`}
                label={copy.paymentMethods.binanceId}
                error={fieldErrors?.binanceId?.message}
              >
                <Input
                  id={`${idPrefix}-${kind}-binance`}
                  className={inputClass}
                  {...typed.register(`methods.${indexInForm}.binanceId`)}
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
    </div>
  );
}

export function paymentDestinationToFormValues(
  methods: {
    kind: PaymentMethodKind;
    enabled: boolean;
    banco: string | null;
    telefono: string | null;
    cedula: string | null;
    numeroCuenta: string | null;
    email: string | null;
    binanceId: string | null;
  }[],
): PaymentMethodFormValues[] {
  return methods.map((method) => ({
    kind: method.kind,
    enabled: method.enabled,
    banco: method.banco ?? "",
    telefono: method.telefono ?? "",
    cedula: method.cedula ?? "",
    numeroCuenta: method.numeroCuenta ?? "",
    email: method.email ?? "",
    binanceId: method.binanceId ?? "",
  }));
}
