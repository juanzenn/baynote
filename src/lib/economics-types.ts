/** Workshop payment method kinds (Venezuela-oriented). */

export const paymentMethodKinds = [
  "pago_movil",
  "transferencia",
  "zelle",
  "binance",
  "efectivo",
] as const;

export type PaymentMethodKind = (typeof paymentMethodKinds)[number];

export type WorkshopPaymentMethodRow = {
  id: string;
  kind: PaymentMethodKind;
  enabled: boolean;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numeroCuenta: string | null;
  email: string | null;
  binanceId: string | null;
};
