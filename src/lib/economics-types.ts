/** Payment method kinds for workshop liquidations (Venezuela-oriented). */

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

export const liquidatableKinds = [
  "part_base",
  "part_delivery",
  "part_markup",
  "labor",
] as const;

export type LiquidatableKind = (typeof liquidatableKinds)[number];

export type LiquidatableUnitRow = {
  id: string;
  customerId: string;
  customerName: string;
  maintenanceRecordId: string;
  jobTitle: string;
  partId: string | null;
  laborEntryId: string | null;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  status: "open" | "liquidated";
  liquidationBatchId: string | null;
};
