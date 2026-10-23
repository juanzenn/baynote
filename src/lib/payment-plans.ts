import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  nextInstallmentDueOn,
  paidToDateCents,
  remainingCents,
} from "@/lib/calculations/payment-plan";
import { copy } from "@/lib/copy";
import type {
  LiquidationInstallmentStatus,
  LiquidationPaymentPlanStatus,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { getSignedMediaUrl } from "@/lib/media";
import { requireWorkshopManager } from "@/lib/workshop";

export type LiquidationInstallmentRow = {
  id: string;
  planId: string;
  liquidationId: string;
  seq: number;
  dueOn: string;
  percentBps: number;
  amountCents: number;
  shareToken: string;
  status: LiquidationInstallmentStatus;
  clientPaymentMethodKind: PaymentMethodKind | null;
  clientPaymentReference: string | null;
  clientPaymentProofPath: string | null;
  clientPaymentProofUrl: string | null;
  clientSubmittedAt: string | null;
  paidAmountCents: number | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelledReason: string | null;
  notes: string | null;
};

export type LiquidationPaymentPlanDetail = {
  id: string;
  liquidationId: string;
  status: LiquidationPaymentPlanStatus;
  orderTotalCents: number;
  settledAt: string | null;
  paidToDateCents: number;
  remainingCents: number;
  nextDueOn: string | null;
  installments: LiquidationInstallmentRow[];
};

type PlanDbRow = {
  id: string;
  liquidation_id: string;
  status: LiquidationPaymentPlanStatus;
  order_total_cents: number;
  settled_at: string | null;
};

type InstallmentDbRow = {
  id: string;
  plan_id: string;
  liquidation_id: string;
  seq: number;
  due_on: string;
  percent_bps: number;
  amount_cents: number;
  share_token: string;
  status: LiquidationInstallmentStatus;
  client_payment_method_kind: PaymentMethodKind | null;
  client_payment_reference: string | null;
  client_payment_proof_path: string | null;
  client_submitted_at: string | null;
  paid_amount_cents: number | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancelled_reason: string | null;
  notes: string | null;
};

async function mapInstallment(
  row: InstallmentDbRow,
): Promise<LiquidationInstallmentRow> {
  return {
    id: row.id,
    planId: row.plan_id,
    liquidationId: row.liquidation_id,
    seq: row.seq,
    dueOn: row.due_on,
    percentBps: row.percent_bps,
    amountCents: row.amount_cents,
    shareToken: row.share_token,
    status: row.status,
    clientPaymentMethodKind: row.client_payment_method_kind,
    clientPaymentReference: row.client_payment_reference,
    clientPaymentProofPath: row.client_payment_proof_path,
    clientPaymentProofUrl: await getSignedMediaUrl(
      row.client_payment_proof_path,
    ),
    clientSubmittedAt: row.client_submitted_at,
    paidAmountCents: row.paid_amount_cents,
    paidAt: row.paid_at,
    cancelledAt: row.cancelled_at,
    cancelledReason: row.cancelled_reason,
    notes: row.notes,
  };
}

export async function getPaymentPlanForLiquidation(
  liquidationId: string,
): Promise<LiquidationPaymentPlanDetail | null> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  return loadPaymentPlan(
    auth.supabase,
    auth.workshopId,
    liquidationId,
  );
}

export async function loadPaymentPlan(
  supabase: SupabaseClient,
  workshopId: string,
  liquidationId: string,
): Promise<LiquidationPaymentPlanDetail | null> {
  const { data: plan, error: planError } = await supabase
    .from("liquidation_payment_plans")
    .select("id, liquidation_id, status, order_total_cents, settled_at")
    .eq("workshop_id", workshopId)
    .eq("liquidation_id", liquidationId)
    .maybeSingle();

  if (planError) {
    throw new Error(planError.message || copy.liquidations.errors.load);
  }
  if (!plan) {
    return null;
  }

  const planRow = plan as PlanDbRow;
  const { data: rows, error: rowsError } = await supabase
    .from("liquidation_installments")
    .select(
      "id, plan_id, liquidation_id, seq, due_on, percent_bps, amount_cents, share_token, status, client_payment_method_kind, client_payment_reference, client_payment_proof_path, client_submitted_at, paid_amount_cents, paid_at, cancelled_at, cancelled_reason, notes",
    )
    .eq("workshop_id", workshopId)
    .eq("plan_id", planRow.id)
    .order("seq", { ascending: true });

  if (rowsError) {
    throw new Error(rowsError.message || copy.liquidations.errors.load);
  }

  const installments = await Promise.all(
    ((rows ?? []) as InstallmentDbRow[]).map(mapInstallment),
  );

  const paid = paidToDateCents(installments);
  return {
    id: planRow.id,
    liquidationId: planRow.liquidation_id,
    status: planRow.status,
    orderTotalCents: planRow.order_total_cents,
    settledAt: planRow.settled_at,
    paidToDateCents: paid,
    remainingCents: remainingCents(planRow.order_total_cents, installments),
    nextDueOn: nextInstallmentDueOn(installments),
    installments,
  };
}

/** Cancel every non-paid installment on the plan (remainder / full settlement). */
export async function cancelOpenInstallments(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    planId: string;
    reason: string;
    now: string;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("liquidation_installments")
    .update({
      status: "cancelled",
      cancelled_at: args.now,
      cancelled_reason: args.reason,
      updated_at: args.now,
    })
    .eq("workshop_id", args.workshopId)
    .eq("plan_id", args.planId)
    .in("status", ["waiting_on_payment", "in_review"]);

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function settlePaymentPlan(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    planId: string;
    now: string;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("liquidation_payment_plans")
    .update({
      status: "settled",
      settled_at: args.now,
      updated_at: args.now,
    })
    .eq("workshop_id", args.workshopId)
    .eq("id", args.planId)
    .eq("status", "active");

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}
