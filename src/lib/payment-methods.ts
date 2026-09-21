import "server-only";

import {
  paymentMethodKinds,
  type PaymentMethodKind,
  type WorkshopPaymentMethodRow,
} from "@/lib/economics-types";
import { createClient } from "@/lib/supabase/server";
import { requireWorkshopOwner } from "@/lib/workshop";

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

const SELECT =
  "id, kind, enabled, banco, telefono, cedula, numero_cuenta, email, binance_id";

/**
 * Return owner-visible methods ordered by kind catalog.
 * Missing kinds are virtual (not inserted on read) so Ajustes → Pagos can
 * render under RLS even before any row exists; upsert writes on save.
 */
export async function listWorkshopPaymentMethods(): Promise<
  WorkshopPaymentMethodRow[]
> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return [];
  }

  const { data, error } = await auth.supabase
    .from("workshop_payment_methods")
    .select(SELECT)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    throw new Error(error.message);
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
  return methods.filter((method) => method.enabled && method.id);
}

/** Seed rows without requiring owner (unused — kept for sync callers). */
export async function ensurePaymentMethodRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workshopId: string,
  userId: string,
) {
  const { data } = await supabase
    .from("workshop_payment_methods")
    .select("kind")
    .eq("workshop_id", workshopId);
  const existing = new Set((data ?? []).map((row) => row.kind as string));
  const missing = paymentMethodKinds.filter((kind) => !existing.has(kind));
  if (missing.length === 0) {
    return;
  }
  await supabase.from("workshop_payment_methods").insert(
    missing.map((kind) => ({
      workshop_id: workshopId,
      created_by: userId,
      kind,
      enabled: false,
    })),
  );
}
