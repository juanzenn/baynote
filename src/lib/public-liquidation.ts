import "server-only";

import { createClient } from "@supabase/supabase-js";

import {
  foldPublicLiquidationLines,
  type PublicLiquidationDisplayLine,
  type PublicLiquidationUnitRaw,
} from "@/lib/calculations/public-liquidation-lines";
import type {
  LiquidatableKind,
  LiquidatableUnitStatus,
  LiquidationStatus,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { getSupabasePublicEnv } from "@/lib/env";

export type { PublicLiquidationDisplayLine };

export type PublicPaymentMethod = {
  id: string;
  kind: PaymentMethodKind;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numeroCuenta: string | null;
  email: string | null;
  binanceId: string | null;
};

export type PublicSharedLiquidation = {
  id: string;
  shareToken: string;
  status: LiquidationStatus;
  workshopName: string | null;
  customerName: string | null;
  clientPaymentMethodKind: PaymentMethodKind | null;
  clientPaymentReference: string | null;
  clientSubmittedAt: string | null;
  confirmedAt: string | null;
  totalCents: number | null;
  /** Client-safe folded lines (no recargo/entrega breakdown). */
  lines: PublicLiquidationDisplayLine[];
  paymentMethods: PublicPaymentMethod[];
};

type RpcUnit = {
  id: string;
  kind: LiquidatableKind;
  label: string;
  amount_cents: number;
  status: LiquidatableUnitStatus;
  job_title: string;
  part_id: string | null;
  labor_entry_id: string | null;
};

type RpcMethod = {
  id: string;
  kind: PaymentMethodKind;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numero_cuenta: string | null;
  email: string | null;
  binance_id: string | null;
};

type RpcPayload = {
  id: string;
  share_token: string;
  status: LiquidationStatus;
  workshop_name: string | null;
  customer_name: string | null;
  client_payment_method_kind: PaymentMethodKind | null;
  client_payment_reference: string | null;
  client_submitted_at: string | null;
  confirmed_at: string | null;
  total_cents: number | null;
  units: RpcUnit[] | null;
  payment_methods: RpcMethod[] | null;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createAnonClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    return null;
  }
  return createClient(env.url, env.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function mapRawUnits(units: RpcUnit[]): PublicLiquidationUnitRaw[] {
  return units.map((unit) => ({
    id: unit.id,
    kind: unit.kind,
    label: unit.label,
    amountCents: unit.amount_cents,
    jobTitle: unit.job_title,
    partId: unit.part_id,
    laborEntryId: unit.labor_entry_id,
  }));
}

export async function getPublicSharedLiquidation(
  shareToken: string,
): Promise<PublicSharedLiquidation | null> {
  if (!UUID_RE.test(shareToken)) {
    return null;
  }

  const supabase = createAnonClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.rpc("get_shared_liquidation", {
    p_share_token: shareToken,
  });

  if (error || !data) {
    return null;
  }

  const payload = data as RpcPayload;
  const rawUnits = mapRawUnits(payload.units ?? []);

  return {
    id: payload.id,
    shareToken: payload.share_token,
    status: payload.status,
    workshopName: payload.workshop_name,
    customerName: payload.customer_name,
    clientPaymentMethodKind: payload.client_payment_method_kind,
    clientPaymentReference: payload.client_payment_reference,
    clientSubmittedAt: payload.client_submitted_at,
    confirmedAt: payload.confirmed_at,
    totalCents: payload.total_cents,
    lines: foldPublicLiquidationLines(rawUnits),
    paymentMethods: (payload.payment_methods ?? []).map((method) => ({
      id: method.id,
      kind: method.kind,
      banco: method.banco,
      telefono: method.telefono,
      cedula: method.cedula,
      numeroCuenta: method.numero_cuenta,
      email: method.email,
      binanceId: method.binance_id,
    })),
  };
}

export async function submitPublicLiquidationPayment(args: {
  shareToken: string;
  paymentMethodId: string;
  paymentReference: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(args.shareToken) || !UUID_RE.test(args.paymentMethodId)) {
    return { ok: false, error: "invalid" };
  }

  const supabase = createAnonClient();
  if (!supabase) {
    return { ok: false, error: "config" };
  }

  const { data, error } = await supabase.rpc("submit_liquidation_payment", {
    p_share_token: args.shareToken,
    p_payment_method_id: args.paymentMethodId,
    p_payment_reference: args.paymentReference,
  });

  if (error) {
    return { ok: false, error: "generic" };
  }

  const payload = data as { ok?: boolean; error?: string } | null;
  if (!payload?.ok) {
    return { ok: false, error: payload?.error ?? "generic" };
  }
  return { ok: true };
}
