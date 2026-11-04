import "server-only";

import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import type {
  LiquidationInstallmentStatus,
  LiquidationStatus,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { getSupabasePublicEnv } from "@/lib/env";
import type { PublicPaymentMethod } from "@/lib/public-liquidation";
import {
  installmentPaymentProofPath,
  isInstallmentPaymentProofPath,
  WORKSHOP_MEDIA_BUCKET,
} from "@/lib/supabase/storage";

export type PublicSharedInstallment = {
  id: string;
  shareToken: string;
  status: LiquidationInstallmentStatus;
  seq: number;
  dueOn: string;
  percentBps: number;
  amountCents: number;
  liquidationId: string;
  liquidationShareToken: string;
  liquidationStatus: LiquidationStatus;
  workshopId: string;
  workshopName: string | null;
  customerName: string | null;
  orderTotalCents: number;
  paidToDateCents: number;
  remainingCents: number;
  nextDueOn: string | null;
  clientPaymentMethodKind: PaymentMethodKind | null;
  clientPaymentReference: string | null;
  hasPaymentProof: boolean;
  clientSubmittedAt: string | null;
  paidAt: string | null;
  paymentMethods: PublicPaymentMethod[];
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
  status: LiquidationInstallmentStatus;
  seq: number;
  due_on: string;
  percent_bps: number;
  amount_cents: number;
  liquidation_id: string;
  liquidation_share_token: string;
  liquidation_status: LiquidationStatus;
  workshop_id: string;
  workshop_name: string | null;
  customer_name: string | null;
  order_total_cents: number;
  paid_to_date_cents: number;
  remaining_cents: number;
  next_due_on: string | null;
  client_payment_method_kind: PaymentMethodKind | null;
  client_payment_reference: string | null;
  has_payment_proof: boolean | null;
  client_submitted_at: string | null;
  paid_at: string | null;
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

export async function getPublicSharedInstallment(
  shareToken: string,
): Promise<PublicSharedInstallment | null> {
  if (!UUID_RE.test(shareToken)) {
    return null;
  }

  const supabase = createAnonClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.rpc(
    "get_shared_liquidation_installment",
    { p_share_token: shareToken },
  );

  if (error || !data) {
    return null;
  }

  const payload = data as RpcPayload;
  return {
    id: payload.id,
    shareToken: payload.share_token,
    status: payload.status,
    seq: payload.seq,
    dueOn: payload.due_on,
    percentBps: payload.percent_bps,
    amountCents: payload.amount_cents,
    liquidationId: payload.liquidation_id,
    liquidationShareToken: payload.liquidation_share_token,
    liquidationStatus: payload.liquidation_status,
    workshopId: payload.workshop_id,
    workshopName: payload.workshop_name,
    customerName: payload.customer_name,
    orderTotalCents: payload.order_total_cents,
    paidToDateCents: Number(payload.paid_to_date_cents) || 0,
    remainingCents: Number(payload.remaining_cents) || 0,
    nextDueOn: payload.next_due_on,
    clientPaymentMethodKind: payload.client_payment_method_kind,
    clientPaymentReference: payload.client_payment_reference,
    hasPaymentProof: Boolean(payload.has_payment_proof),
    clientSubmittedAt: payload.client_submitted_at,
    paidAt: payload.paid_at,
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

export async function submitPublicInstallmentPayment(args: {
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

  const shared = await getPublicSharedInstallment(args.shareToken);
  if (!shared) {
    return { ok: false, error: "not_found" };
  }
  if (shared.status !== "waiting_on_payment") {
    return { ok: false, error: "not_accepting" };
  }
  if (
    !UUID_RE.test(shared.workshopId) ||
    !UUID_RE.test(shared.liquidationId) ||
    !UUID_RE.test(shared.id)
  ) {
    return { ok: false, error: "generic" };
  }

  const fileName = `${randomUUID()}.jpg`;
  const proofPath = installmentPaymentProofPath(
    shared.workshopId,
    shared.liquidationId,
    shared.id,
    fileName,
  );

  if (
    !isInstallmentPaymentProofPath(
      proofPath,
      shared.workshopId,
      shared.liquidationId,
      shared.id,
    )
  ) {
    return { ok: false, error: "proof" };
  }

  const proofBytes = new Uint8Array(await args.proofFile.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .upload(proofPath, proofBytes, {
      upsert: false,
      contentType: args.proofFile.type || "image/jpeg",
      cacheControl: "3600",
    });

  if (uploadError) {
    console.error(
      "[public-installment] proof upload failed:",
      uploadError.message,
    );
    return { ok: false, error: "proof" };
  }

  const { data, error } = await supabase.rpc("submit_installment_payment", {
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
