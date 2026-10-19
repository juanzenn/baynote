import "server-only";

import {
  paymentMethodKinds,
  type PaymentMethodKind,
  type WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import { requireWorkshopManager } from "@/lib/workshop";

type PaymentMethodDbRow = {
  id: string;
  kind: PaymentMethodKind;
  enabled: boolean;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numero_cuenta: string | null;
  email: string | null;
  binance_id: string | null;
};

function mapRow(row: PaymentMethodDbRow): WorkshopPaymentMethodRow {
  return {
    id: row.id,
    kind: row.kind,
    enabled: row.enabled,
    banco: row.banco,
    telefono: row.telefono,
    cedula: row.cedula,
    numeroCuenta: row.numero_cuenta,
    email: row.email,
    binanceId: row.binance_id,
  };
}

function emptyMethod(kind: PaymentMethodKind): WorkshopPaymentMethodRow {
  return {
    id: "",
    kind,
    enabled: false,
    banco: null,
    telefono: null,
    cedula: null,
    numeroCuenta: null,
    email: null,
    binanceId: null,
  };
}

function allEmptyMethods(): WorkshopPaymentMethodRow[] {
  return paymentMethodKinds.map(emptyMethod);
}

const SELECT =
  "id, kind, enabled, banco, telefono, cedula, numero_cuenta, email, binance_id";

/**
 * Owner-visible methods ordered by kind catalog.
 * Never inserts. Missing kinds are virtual until the owner saves one.
 * Select failures (e.g. missing RLS/grants) degrade to empty templates
 * so Ajustes → Pagos still renders.
 */
export async function listWorkshopPaymentMethods(): Promise<
  WorkshopPaymentMethodRow[]
> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return [];
  }

  const { data, error } = await auth.supabase
    .from("workshop_payment_methods")
    .select(SELECT)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    console.error(
      "[payment-methods] select failed:",
      error.message,
      error.code,
      error.details,
    );
    return allEmptyMethods();
  }

  const byKind = new Map(
    ((data ?? []) as PaymentMethodDbRow[]).map((row) => [
      row.kind,
      mapRow(row),
    ]),
  );

  return paymentMethodKinds.map(
    (kind) => byKind.get(kind) ?? emptyMethod(kind),
  );
}

export async function listEnabledPaymentMethods(): Promise<
  WorkshopPaymentMethodRow[]
> {
  const methods = await listWorkshopPaymentMethods();
  return methods.filter((method) => method.enabled && Boolean(method.id));
}
