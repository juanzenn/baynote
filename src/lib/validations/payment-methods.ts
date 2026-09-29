import { z } from "zod";

import { copy } from "@/lib/copy";
import {
  paymentMethodKinds,
  type PaymentMethodKind,
} from "@/lib/economics-types";

const optionalText = z.string().trim();

export const paymentMethodKindSchema = z.enum(paymentMethodKinds);

export const paymentMethodFormSchema = z
  .object({
    kind: paymentMethodKindSchema,
    enabled: z.boolean(),
    banco: optionalText,
    telefono: optionalText,
    cedula: optionalText,
    numeroCuenta: optionalText,
    email: optionalText,
    binanceId: optionalText,
  })
  .superRefine((values, ctx) => {
    if (!values.enabled) {
      return;
    }
    const need = (path: keyof typeof values, message: string) => {
      const raw = values[path];
      if (typeof raw !== "string" || raw.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [path],
          message,
        });
      }
    };
    switch (values.kind) {
      case "pago_movil":
        need("banco", copy.paymentMethods.errors.banco);
        need("telefono", copy.paymentMethods.errors.telefono);
        need("cedula", copy.paymentMethods.errors.cedula);
        break;
      case "transferencia":
        need("banco", copy.paymentMethods.errors.banco);
        need("cedula", copy.paymentMethods.errors.cedula);
        need("numeroCuenta", copy.paymentMethods.errors.numeroCuenta);
        break;
      case "zelle":
        need("email", copy.paymentMethods.errors.email);
        break;
      case "binance":
        need("binanceId", copy.paymentMethods.errors.binanceId);
        break;
      case "efectivo":
        break;
    }
  });

export type PaymentMethodFormValues = z.infer<typeof paymentMethodFormSchema>;

export const paymentMethodsBatchSchema = z.object({
  methods: z.array(paymentMethodFormSchema).min(1),
});

export type PaymentMethodsBatchValues = z.infer<
  typeof paymentMethodsBatchSchema
>;

function emptyOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function paymentMethodToColumns(values: PaymentMethodFormValues) {
  const empty = {
    banco: null as string | null,
    telefono: null as string | null,
    cedula: null as string | null,
    numero_cuenta: null as string | null,
    email: null as string | null,
    binance_id: null as string | null,
  };

  switch (values.kind) {
    case "pago_movil":
      return {
        ...empty,
        banco: emptyOrNull(values.banco),
        telefono: emptyOrNull(values.telefono),
        cedula: emptyOrNull(values.cedula),
      };
    case "transferencia":
      return {
        ...empty,
        banco: emptyOrNull(values.banco),
        cedula: emptyOrNull(values.cedula),
        numero_cuenta: emptyOrNull(values.numeroCuenta),
      };
    case "zelle":
      return { ...empty, email: emptyOrNull(values.email) };
    case "binance":
      return { ...empty, binance_id: emptyOrNull(values.binanceId) };
    case "efectivo":
      return empty;
  }
}

export function isPaymentMethodKind(value: string): value is PaymentMethodKind {
  return (paymentMethodKinds as readonly string[]).includes(value);
}

/** At least one enabled destination (required for provider create/update). */
export const paymentMethodsRequireEnabledSchema = paymentMethodsBatchSchema.superRefine(
  (values, ctx) => {
    if (!values.methods.some((method) => method.enabled)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["methods"],
        message: copy.paymentMethods.errors.requireEnabled,
      });
    }
  },
);
