import "server-only";

import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import {
  foldPublicLiquidationLines,
  type PublicLiquidationDisplayLine,
  type PublicLiquidationUnitRaw,
} from "@/lib/calculations/public-liquidation-lines";
import type {
  LiquidatableKind,
  LiquidatableUnitStatus,
  LiquidationInstallmentStatus,
  LiquidationPaymentPlanStatus,
  LiquidationStatus,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { getSupabasePublicEnv } from "@/lib/env";
import {
  isLiquidationPaymentProofPath,
  liquidationPaymentProofPath,
  WORKSHOP_MEDIA_BUCKET,
} from "@/lib/supabase/storage";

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

export type PublicPlanInstallmentSummary = {
  id: string;
  seq: number;
  dueOn: string;
  percentBps: number;
  amountCents: number;
  status: LiquidationInstallmentStatus;
  clientPaymentReference: string | null;
  paidAt: string | null;
};

export type PublicPaymentPlanSummary = {
  id: string;
  status: LiquidationPaymentPlanStatus;
  orderTotalCents: number;
  paidToDateCents: number;
  remainingCents: number;
  nextDueOn: string | null;
  installments: PublicPlanInstallmentSummary[];
};

export type PublicSharedLiquidation = {
  id: string;
  shareToken: string;
  status: LiquidationStatus;
  workshopId: string;
  workshopName: string | null;
  customerName: string | null;
  clientPaymentMethodKind: PaymentMethodKind | null;
  clientPaymentReference: string | null;
  hasPaymentProof: boolean;
  clientSubmittedAt: string | null;
  confirmedAt: string | null;
  totalCents: number | null;
  /** Client-safe folded lines (no recargo/entrega breakdown). */
  lines: PublicLiquidationDisplayLine[];
  paymentMethods: PublicPaymentMethod[];
  paymentPlan: PublicPaymentPlanSummary | null;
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
  brand: string | null;
  notes: string | null;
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

type RpcPlanInstallment = {
  id: string;
  seq: number;
  due_on: string;
  percent_bps: number;
  amount_cents: number;
  status: LiquidationInstallmentStatus;
  client_payment_reference: string | null;
  paid_at: string | null;
};

type RpcPaymentPlan = {
  id: string;
  status: LiquidationPaymentPlanStatus;
  order_total_cents: number;
  paid_to_date_cents: number;
  remaining_cents: number;
  next_due_on: string | null;
  installments: RpcPlanInstallment[] | null;
};

type RpcPayload = {
  id: string;
  share_token: string;
  status: LiquidationStatus;
  workshop_id: string;
  workshop_name: string | null;
  customer_name: string | null;
  client_payment_method_kind: PaymentMethodKind | null;
  client_payment_reference: string | null;
  has_payment_proof: boolean | null;
  client_submitted_at: string | null;
  confirmed_at: string | null;
  total_cents: number | null;
  units: RpcUnit[] | null;
  payment_methods: RpcMethod[] | null;
  payment_plan: RpcPaymentPlan | null;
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
    brand: unit.brand,
    notes: unit.notes,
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
  const plan = payload.payment_plan;

  return {
    id: payload.id,
    shareToken: payload.share_token,
    status: payload.status,
    workshopId: payload.workshop_id,
    workshopName: payload.workshop_name,
    customerName: payload.customer_name,
    clientPaymentMethodKind: payload.client_payment_method_kind,
    clientPaymentReference: payload.client_payment_reference,
    hasPaymentProof: Boolean(payload.has_payment_proof),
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
    paymentPlan: plan
      ? {
          id: plan.id,
          status: plan.status,
          orderTotalCents: plan.order_total_cents,
          paidToDateCents: Number(plan.paid_to_date_cents) || 0,
          remainingCents: Number(plan.remaining_cents) || 0,
          nextDueOn: plan.next_due_on,
          installments: (plan.installments ?? []).map((row) => ({
            id: row.id,
            seq: row.seq,
            dueOn: row.due_on,
            percentBps: row.percent_bps,
            amountCents: row.amount_cents,
            status: row.status,
            clientPaymentReference: row.client_payment_reference,
            paidAt: row.paid_at,
          })),
        }
      : null,
  };
}

export async function submitPublicLiquidationPayment(args: {
  shareToken: string;
  paymentMethodId: string;
  paymentReference: string;
  proofFile: File;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(args.shareToken) || !UUID_RE.test(args.paymentMethodId)) {
    return { ok: false, error: "invalid" };
  }

  if (!(args.proofFile instanceof File) || args.proofFile.size === 0) {
    return { ok: false, error: "proof" };
  }

  const supabase = createAnonClient();
  if (!supabase) {
    return { ok: false, error: "config" };
  }

  const shared = await getPublicSharedLiquidation(args.shareToken);
  if (!shared) {
    return { ok: false, error: "not_found" };
  }
  if (shared.status !== "waiting_on_payment") {
    return { ok: false, error: "not_accepting" };
  }
  if (!UUID_RE.test(shared.workshopId) || !UUID_RE.test(shared.id)) {
    return { ok: false, error: "generic" };
  }

  const fileName = `${randomUUID()}.jpg`;
  const proofPath = liquidationPaymentProofPath(
    shared.workshopId,
    shared.id,
    fileName,
  );

  if (!isLiquidationPaymentProofPath(proofPath, shared.workshopId, shared.id)) {
    return { ok: false, error: "proof" };
  }

  const { error: uploadError } = await supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .upload(proofPath, args.proofFile, {
      upsert: false,
      contentType: args.proofFile.type || "image/jpeg",
      cacheControl: "3600",
    });

  if (uploadError) {
    return { ok: false, error: "proof" };
  }

  const { data, error } = await supabase.rpc("submit_liquidation_payment", {
    p_share_token: args.shareToken,
    p_payment_method_id: args.paymentMethodId,
    p_payment_reference: args.paymentReference,
    p_payment_proof_path: proofPath,
  });

  if (error) {
    await supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { ok: false, error: "generic" };
  }

  const payload = data as { ok?: boolean; error?: string } | null;
  if (!payload?.ok) {
    await supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { ok: false, error: payload?.error ?? "generic" };
  }
  return { ok: true };
}
