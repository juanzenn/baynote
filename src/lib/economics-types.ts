/** Workshop payment method kinds (Venezuela-oriented). */

export const paymentMethodKinds = [
  "pago_movil",
  "transferencia",
  "zelle",
  "binance",
  "efectivo",
] as const;

export type PaymentMethodKind = (typeof paymentMethodKinds)[number];

/** Shared destination field shape (workshop / member / provider). */
export type PaymentDestinationRow = {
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

export type WorkshopPaymentMethodRow = PaymentDestinationRow;

/** Service provider kinds under Finanzas → Proveedores (ADR 0009). */
export const serviceProviderKinds = [
  "delivery",
  "parts_store",
  "machine_shop",
  "other",
] as const;

export type ServiceProviderKind = (typeof serviceProviderKinds)[number];

export const liquidationStatuses = [
  "in_progress",
  "waiting_on_payment",
  "in_review",
  "completed",
  "cancelled",
] as const;

export type LiquidationStatus = (typeof liquidationStatuses)[number];

export const liquidationPaymentPlanStatuses = ["active", "settled"] as const;

export type LiquidationPaymentPlanStatus =
  (typeof liquidationPaymentPlanStatuses)[number];

export const liquidationInstallmentStatuses = [
  "waiting_on_payment",
  "in_review",
  "paid",
  "cancelled",
] as const;

export type LiquidationInstallmentStatus =
  (typeof liquidationInstallmentStatuses)[number];

export const liquidatableKinds = [
  "part_base",
  "part_delivery",
  "part_markup",
  "labor",
] as const;

export type LiquidatableKind = (typeof liquidatableKinds)[number];

export const liquidatableUnitStatuses = [
  "free",
  "attached",
  "liquidated",
] as const;

export type LiquidatableUnitStatus = (typeof liquidatableUnitStatuses)[number];

/** Caja ledger movement direction (ADR 0009). */
export const cajaMovementDirections = ["credit", "debit"] as const;

export type CajaMovementDirection = (typeof cajaMovementDirections)[number];

/** Caja movement kinds; payout kinds used from nómina (#178) onward. */
export const cajaMovementKinds = [
  "liquidation_credit",
  "nomina_payout",
  "proveedor_payout",
  "utilidad_retiro",
] as const;

export type CajaMovementKind = (typeof cajaMovementKinds)[number];

/** Payable / shop line kinds (ADR 0009 / #178). part_base = shop recovery only. */
export const payableOweKinds = [
  "labor",
  "part_markup",
  "part_delivery",
  "part_base",
] as const;

export type PayableOweKind = (typeof payableOweKinds)[number];

export const payableOweStatuses = [
  "free",
  "assigned",
  "paid",
  "shop",
] as const;

export type PayableOweStatus = (typeof payableOweStatuses)[number];

export const payableOweAssigneeKinds = ["member", "provider"] as const;

export type PayableOweAssigneeKind = (typeof payableOweAssigneeKinds)[number];

export const payableOweDestinationSources = [
  "workshop_method",
  "member_method",
  "provider_method",
] as const;

export type PayableOweDestinationSource =
  (typeof payableOweDestinationSources)[number];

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
  status: LiquidatableUnitStatus;
  liquidationId: string | null;
  /** Live-joined from parts when partId is set (client-facing displays). */
  brand?: string | null;
  notes?: string | null;
};
