import { copy } from "@/lib/copy";
import type { PaymentMethodKind } from "@/lib/economics-types";

const FIELD_KEYS = [
  "banco",
  "telefono",
  "cedula",
  "numeroCuenta",
  "email",
  "binanceId",
] as const;

export type PaymentMethodDestinationFields = {
  kind: PaymentMethodKind;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numeroCuenta: string | null;
  email: string | null;
  binanceId: string | null;
};

export function PaymentMethodDestinations({
  method,
}: {
  method: PaymentMethodDestinationFields;
}) {
  return (
    <>
      {FIELD_KEYS.map((key) => {
        const value = method[key];
        return value ? (
          <p key={key}>
            {copy.paymentMethods[key]}: {value}
          </p>
        ) : null;
      })}
      {method.kind === "efectivo" ? (
        <p>{copy.paymentMethods.efectivoHint}</p>
      ) : null}
    </>
  );
}
