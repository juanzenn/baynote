"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { creditCajaForLiquidation } from "@/lib/caja";
import { createOweLinesForLiquidation } from "@/lib/owe-lines-create";
import { cajaCreditCentsFromUnits } from "@/lib/calculations/caja";
import {
  allocateBpsAcrossAmounts,
  allocateInstallmentCents,
  paidToDateCents,
  percentBpsFromAmounts,
} from "@/lib/calculations/payment-plan";
import { copy } from "@/lib/copy";
import type { LiquidatableKind } from "@/lib/economics-types";
import {
  getProofFileFromFormData,
  proofFileBytes,
} from "@/lib/images/proof-file";
import {
  cancelOpenInstallments,
  settlePaymentPlan,
} from "@/lib/payment-plans";
import { routes } from "@/lib/routes";
import {
  installmentPaymentProofPath,
  isInstallmentPaymentProofPath,
  liquidationPaymentProofPath,
  isLiquidationPaymentProofPath,
  WORKSHOP_MEDIA_BUCKET,
} from "@/lib/supabase/storage";
import {
  confirmInstallmentSchema,
  createPaymentPlanAmountCentsList,
  createPaymentPlanBpsList,
  createPaymentPlanSchema,
  reportInstallmentSchema,
  updatePaymentPlanAmountCentsList,
  updatePaymentPlanBpsList,
  updatePaymentPlanSchema,
} from "@/lib/validations/payment-plans";
import { reportManualPaymentSchema } from "@/lib/validations/liquidations";
import { requireWorkshopOwner } from "@/lib/workshop";

function revalidatePlanPaths(liquidationId: string) {
  revalidatePath(routes.liquidations);
  revalidatePath(routes.liquidation(liquidationId));
  revalidatePath(routes.caja);
}

export async function createPaymentPlan(
  liquidationId: string,
  input: unknown,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = createPaymentPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.liquidations.errors.planCreate,
    };
  }

  const { data: liquidation, error: liqError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (liqError || !liquidation) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (liquidation.status !== "waiting_on_payment") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: existingPlan } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .maybeSingle();

  if (existingPlan?.id) {
    return { error: copy.liquidations.errors.planExists };
  }

  const { data: units, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("amount_cents")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "attached");

  if (unitsError) {
    return { error: copy.liquidations.errors.planCreate };
  }

  const orderTotalCents = (units ?? []).reduce(
    (sum, row) => sum + (row.amount_cents as number),
    0,
  );
  if (orderTotalCents <= 0) {
    return { error: copy.liquidations.errors.noUnits };
  }

  let bpsList: number[];
  let amounts: number[];
  try {
    if (parsed.data.mode === "percent") {
      bpsList = createPaymentPlanBpsList(parsed.data);
      amounts = allocateInstallmentCents(orderTotalCents, bpsList);
    } else {
      amounts = createPaymentPlanAmountCentsList(parsed.data);
      const amountSum = amounts.reduce((sum, value) => sum + value, 0);
      if (amountSum !== orderTotalCents) {
        return { error: copy.liquidations.errors.planAmountSum };
      }
      bpsList = percentBpsFromAmounts(amounts);
    }
  } catch {
    return {
      error:
        parsed.data.mode === "amount"
          ? copy.liquidations.errors.planAmountSum
          : copy.liquidations.errors.planPercent,
    };
  }

  const { data: plan, error: planError } = await auth.supabase
    .from("liquidation_payment_plans")
    .insert({
      workshop_id: auth.workshopId,
      liquidation_id: liquidationId,
      created_by: auth.user.id,
      status: "active",
      order_total_cents: orderTotalCents,
    })
    .select("id")
    .single();

  if (planError || !plan) {
    return {
      error: `${copy.liquidations.errors.planCreate}${planError?.message ? ` (${planError.message})` : ""}`,
    };
  }

  const installmentRows = parsed.data.installments.map((row, index) => ({
    workshop_id: auth.workshopId,
    plan_id: plan.id as string,
    liquidation_id: liquidationId,
    seq: index + 1,
    due_on: row.dueOn,
    percent_bps: bpsList[index]!,
    amount_cents: amounts[index]!,
    status: "waiting_on_payment" as const,
  }));

  const { error: insertError } = await auth.supabase
    .from("liquidation_installments")
    .insert(installmentRows);

  if (insertError) {
    await auth.supabase
      .from("liquidation_payment_plans")
      .delete()
      .eq("id", plan.id as string)
      .eq("workshop_id", auth.workshopId);
    return {
      error: `${copy.liquidations.errors.planCreate}${insertError.message ? ` (${insertError.message})` : ""}`,
    };
  }

  revalidatePlanPaths(liquidationId);
  return { success: copy.liquidations.plan.created, planId: plan.id as string };
}

/**
 * Owner updates unpaid (`waiting_on_payment`) installments on an active plan.
 * Paid / cancelled rows stay locked. Blocked while any cuota is `in_review`.
 */
export async function updatePaymentPlan(
  liquidationId: string,
  input: unknown,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = updatePaymentPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.liquidations.errors.planUpdate,
    };
  }

  const { data: liquidation, error: liqError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (liqError || !liquidation) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (liquidation.status !== "waiting_on_payment") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: plan, error: planError } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("id, status, order_total_cents")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "active")
    .maybeSingle();

  if (planError || !plan) {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: installmentRows, error: rowsError } = await auth.supabase
    .from("liquidation_installments")
    .select("id, seq, status, percent_bps, amount_cents, paid_amount_cents")
    .eq("workshop_id", auth.workshopId)
    .eq("plan_id", plan.id as string)
    .order("seq", { ascending: true });

  if (rowsError || !installmentRows) {
    return { error: copy.liquidations.errors.planUpdate };
  }

  if (installmentRows.some((row) => row.status === "in_review")) {
    return { error: copy.liquidations.errors.planEditInReview };
  }

  const waitingRows = installmentRows.filter(
    (row) => row.status === "waiting_on_payment",
  );
  const lockedRows = installmentRows.filter(
    (row) => row.status !== "waiting_on_payment",
  );

  if (waitingRows.length === 0) {
    return { error: copy.liquidations.errors.planEditNoUnpaid };
  }

  const paidCount = installmentRows.filter((row) => row.status === "paid").length;
  if (paidCount === 0 && parsed.data.installments.length < 2) {
    return {
      error:
        parsed.data.mode === "amount"
          ? copy.liquidations.errors.planRowsAmount
          : copy.liquidations.errors.planRows,
    };
  }

  const waitingById = new Map(
    waitingRows.map((row) => [row.id as string, row]),
  );
  const payloadIds = new Set<string>();
  for (const row of parsed.data.installments) {
    if (!row.id) {
      continue;
    }
    if (!waitingById.has(row.id)) {
      return { error: copy.liquidations.errors.planEditPaidLocked };
    }
    if (payloadIds.has(row.id)) {
      return { error: copy.liquidations.errors.planUpdate };
    }
    payloadIds.add(row.id);
  }

  const orderTotalCents = plan.order_total_cents as number;
  const remainingBalanceCents = orderTotalCents - paidToDateCents(
    installmentRows.map((row) => ({
      status: row.status as string,
      amountCents: row.amount_cents as number,
      paidAmountCents: row.paid_amount_cents as number | null,
    })),
  );

  if (remainingBalanceCents <= 0) {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  let unpaidAmounts: number[];
  try {
    if (parsed.data.mode === "percent") {
      const bpsOfRemaining = updatePaymentPlanBpsList(parsed.data);
      unpaidAmounts = allocateInstallmentCents(
        remainingBalanceCents,
        bpsOfRemaining,
      );
    } else {
      unpaidAmounts = updatePaymentPlanAmountCentsList(parsed.data);
      const amountSum = unpaidAmounts.reduce((sum, value) => sum + value, 0);
      if (amountSum !== remainingBalanceCents) {
        return { error: copy.liquidations.errors.planAmountSumRemaining };
      }
    }
  } catch {
    return {
      error:
        parsed.data.mode === "amount"
          ? copy.liquidations.errors.planAmountSumRemaining
          : copy.liquidations.errors.planPercent,
    };
  }

  const lockedBps = lockedRows.reduce(
    (sum, row) => sum + (row.percent_bps as number),
    0,
  );
  const unpaidBpsBudget = 10_000 - lockedBps;
  if (unpaidBpsBudget <= 0) {
    return { error: copy.liquidations.errors.planUpdate };
  }

  let unpaidBps: number[];
  try {
    unpaidBps = allocateBpsAcrossAmounts(unpaidAmounts, unpaidBpsBudget);
  } catch {
    return { error: copy.liquidations.errors.planUpdate };
  }

  const now = new Date().toISOString();
  const maxSeq = installmentRows.reduce(
    (max, row) => Math.max(max, row.seq as number),
    0,
  );
  let nextSeq = maxSeq;

  const toDelete = waitingRows
    .filter((row) => !payloadIds.has(row.id as string))
    .map((row) => row.id as string);

  if (toDelete.length > 0) {
    const { error: deleteError } = await auth.supabase
      .from("liquidation_installments")
      .delete()
      .eq("workshop_id", auth.workshopId)
      .eq("plan_id", plan.id as string)
      .in("id", toDelete)
      .eq("status", "waiting_on_payment");

    if (deleteError) {
      return {
        error: `${copy.liquidations.errors.planUpdate}${deleteError.message ? ` (${deleteError.message})` : ""}`,
      };
    }
  }

  for (let index = 0; index < parsed.data.installments.length; index += 1) {
    const draft = parsed.data.installments[index]!;
    const amountCents = unpaidAmounts[index]!;
    const percentBps = unpaidBps[index]!;
    const dueOn = draft.dueOn;

    if (draft.id) {
      const { error: updateError } = await auth.supabase
        .from("liquidation_installments")
        .update({
          due_on: dueOn,
          amount_cents: amountCents,
          percent_bps: percentBps,
          updated_at: now,
        })
        .eq("id", draft.id)
        .eq("workshop_id", auth.workshopId)
        .eq("status", "waiting_on_payment");

      if (updateError) {
        return {
          error: `${copy.liquidations.errors.planUpdate}${updateError.message ? ` (${updateError.message})` : ""}`,
        };
      }
      continue;
    }

    nextSeq += 1;
    const { error: insertError } = await auth.supabase
      .from("liquidation_installments")
      .insert({
        workshop_id: auth.workshopId,
        plan_id: plan.id as string,
        liquidation_id: liquidationId,
        seq: nextSeq,
        due_on: dueOn,
        percent_bps: percentBps,
        amount_cents: amountCents,
        status: "waiting_on_payment",
      });

    if (insertError) {
      return {
        error: `${copy.liquidations.errors.planUpdate}${insertError.message ? ` (${insertError.message})` : ""}`,
      };
    }
  }

  revalidatePlanPaths(liquidationId);
  return { success: copy.liquidations.plan.updated };
}

export async function confirmInstallmentPayment(
  installmentId: string,
  input: unknown,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = confirmInstallmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        copy.liquidations.errors.installmentConfirm,
    };
  }

  const { data: installment, error: instError } = await auth.supabase
    .from("liquidation_installments")
    .select(
      "id, plan_id, liquidation_id, amount_cents, status, workshop_id",
    )
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (instError || !installment) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (installment.status !== "in_review") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await auth.supabase
    .from("liquidation_installments")
    .update({
      status: "paid",
      paid_amount_cents: installment.amount_cents as number,
      paid_at: now,
      confirmed_by: auth.user.id,
      notes: parsed.data.notes?.trim() || null,
      updated_at: now,
    })
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId);

  if (updateError) {
    return { error: copy.liquidations.errors.installmentConfirm };
  }

  const settled = await maybeCompleteLiquidationFromPlan(auth, {
    planId: installment.plan_id as string,
    liquidationId: installment.liquidation_id as string,
    now,
  });
  if (settled.error) {
    return { error: settled.error };
  }

  revalidatePlanPaths(installment.liquidation_id as string);
  return { success: copy.liquidations.plan.confirmedInstallment };
}

export async function returnInstallmentToWaiting(installmentId: string) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: installment, error: instError } = await auth.supabase
    .from("liquidation_installments")
    .select("id, liquidation_id, status, client_payment_proof_path")
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (instError || !installment) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (installment.status !== "in_review") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const proofPath =
    typeof installment.client_payment_proof_path === "string"
      ? installment.client_payment_proof_path
      : null;

  const now = new Date().toISOString();
  const { error } = await auth.supabase
    .from("liquidation_installments")
    .update({
      status: "waiting_on_payment",
      client_payment_method_id: null,
      client_payment_method_kind: null,
      client_payment_reference: null,
      client_payment_proof_path: null,
      client_submitted_at: null,
      updated_at: now,
    })
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.installmentReturn };
  }

  if (proofPath) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
  }

  revalidatePlanPaths(installment.liquidation_id as string);
  return { success: copy.liquidations.plan.returnedInstallment };
}

/**
 * Owner reports a single installment as paid (skips in_review).
 * Does not complete the liquidación unless this was the last open cuota.
 */
export async function reportInstallmentPayment(
  installmentId: string,
  formData: FormData,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = reportInstallmentSchema.safeParse({
    paymentMethodId: String(formData.get("paymentMethodId") ?? ""),
    paymentReference: String(formData.get("paymentReference") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        copy.liquidations.errors.installmentReport,
    };
  }

  const proof = getProofFileFromFormData(formData);
  if (!proof) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const { data: installment, error: instError } = await auth.supabase
    .from("liquidation_installments")
    .select(
      "id, plan_id, liquidation_id, amount_cents, status",
    )
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (instError || !installment) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (installment.status !== "waiting_on_payment") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: method, error: methodError } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id, kind, enabled")
    .eq("id", parsed.data.paymentMethodId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (methodError || !method || !method.enabled) {
    return { error: copy.liquidations.public.errors.method_invalid };
  }

  const reference = parsed.data.paymentReference.trim();
  if (method.kind !== "efectivo" && reference === "") {
    return { error: copy.liquidations.public.errors.reference };
  }

  const fileName = `${randomUUID()}.jpg`;
  const proofPath = installmentPaymentProofPath(
    auth.workshopId,
    installment.liquidation_id as string,
    installmentId,
    fileName,
  );
  if (
    !isInstallmentPaymentProofPath(
      proofPath,
      auth.workshopId,
      installment.liquidation_id as string,
      installmentId,
    )
  ) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const proofBytes = await proofFileBytes(proof);
  const { error: uploadError } = await auth.supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .upload(proofPath, proofBytes, {
      upsert: false,
      contentType: proof.type || "image/jpeg",
      cacheControl: "3600",
    });

  if (uploadError) {
    console.error(
      "[payment-plans] installment proof upload failed:",
      uploadError.message,
    );
    return { error: copy.liquidations.public.errors.proof };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await auth.supabase
    .from("liquidation_installments")
    .update({
      status: "paid",
      client_payment_method_id: method.id as string,
      client_payment_method_kind: method.kind as string,
      client_payment_reference: reference || null,
      client_payment_proof_path: proofPath,
      client_submitted_at: now,
      paid_amount_cents: installment.amount_cents as number,
      paid_at: now,
      confirmed_by: auth.user.id,
      notes: parsed.data.notes?.trim() || null,
      updated_at: now,
    })
    .eq("id", installmentId)
    .eq("workshop_id", auth.workshopId);

  if (updateError) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.installmentReport };
  }

  const settled = await maybeCompleteLiquidationFromPlan(auth, {
    planId: installment.plan_id as string,
    liquidationId: installment.liquidation_id as string,
    now,
  });
  if (settled.error) {
    return { error: settled.error };
  }

  revalidatePlanPaths(installment.liquidation_id as string);
  return { success: copy.liquidations.plan.reportedInstallment };
}

/**
 * Owner reports full remaining balance: cancel open cuotas, liquidate all units.
 */
export async function reportFullPlanPayment(
  liquidationId: string,
  formData: FormData,
) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = reportManualPaymentSchema.safeParse({
    paymentMethodId: String(formData.get("paymentMethodId") ?? ""),
    paymentReference: String(formData.get("paymentReference") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        copy.liquidations.errors.reportManual,
    };
  }

  const proof = getProofFileFromFormData(formData);
  if (!proof) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const { data: liquidation, error: liqError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (liqError || !liquidation) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (liquidation.status !== "waiting_on_payment") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: plan, error: planError } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("id, status, order_total_cents")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "active")
    .maybeSingle();

  if (planError || !plan) {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: method, error: methodError } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id, kind, enabled")
    .eq("id", parsed.data.paymentMethodId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (methodError || !method || !method.enabled) {
    return { error: copy.liquidations.public.errors.method_invalid };
  }

  const reference = parsed.data.paymentReference.trim();
  if (method.kind !== "efectivo" && reference === "") {
    return { error: copy.liquidations.public.errors.reference };
  }

  const fileName = `${randomUUID()}.jpg`;
  const proofPath = liquidationPaymentProofPath(
    auth.workshopId,
    liquidationId,
    fileName,
  );
  if (!isLiquidationPaymentProofPath(proofPath, auth.workshopId, liquidationId)) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const proofBytes = await proofFileBytes(proof);
  const { error: uploadError } = await auth.supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .upload(proofPath, proofBytes, {
      upsert: false,
      contentType: proof.type || "image/jpeg",
      cacheControl: "3600",
    });

  if (uploadError) {
    console.error(
      "[payment-plans] full-plan proof upload failed:",
      uploadError.message,
    );
    return { error: copy.liquidations.public.errors.proof };
  }

  const now = new Date().toISOString();
  const cancelled = await cancelOpenInstallments(auth.supabase, {
    workshopId: auth.workshopId,
    planId: plan.id as string,
    reason: copy.liquidations.plan.cancelledReasonFull,
    now,
  });
  if (cancelled.error) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.reportManual };
  }

  const completed = await completeLiquidationAllUnits(auth, {
    liquidationId,
    paymentMethodId: method.id as string,
    paymentMethodKind: method.kind as string,
    paymentReference: reference || null,
    proofPath,
    notes: parsed.data.notes?.trim() || null,
    totalCents: plan.order_total_cents as number,
    now,
    clientSubmittedAt: now,
  });
  if (completed.error) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: completed.error };
  }

  await settlePaymentPlan(auth.supabase, {
    workshopId: auth.workshopId,
    planId: plan.id as string,
    now,
  });

  revalidatePlanPaths(liquidationId);
  return { success: copy.liquidations.plan.reportedFull };
}

type OwnerAuth = Exclude<
  Awaited<ReturnType<typeof requireWorkshopOwner>>,
  { error: string }
>;

async function maybeCompleteLiquidationFromPlan(
  auth: OwnerAuth,
  args: { planId: string; liquidationId: string; now: string },
): Promise<{ error: string | null }> {
  const { data: openRows, error: openError } = await auth.supabase
    .from("liquidation_installments")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("plan_id", args.planId)
    .in("status", ["waiting_on_payment", "in_review"]);

  if (openError) {
    return { error: copy.liquidations.errors.installmentConfirm };
  }
  if ((openRows ?? []).length > 0) {
    return { error: null };
  }

  const { data: plan } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("order_total_cents")
    .eq("id", args.planId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  const completed = await completeLiquidationAllUnits(auth, {
    liquidationId: args.liquidationId,
    paymentMethodId: null,
    paymentMethodKind: null,
    paymentReference: null,
    proofPath: null,
    notes: null,
    totalCents: (plan?.order_total_cents as number | undefined) ?? null,
    now: args.now,
    clientSubmittedAt: null,
    preserveExistingClaim: true,
  });
  if (completed.error) {
    return { error: completed.error };
  }

  await settlePaymentPlan(auth.supabase, {
    workshopId: auth.workshopId,
    planId: args.planId,
    now: args.now,
  });
  return { error: null };
}

async function completeLiquidationAllUnits(
  auth: OwnerAuth,
  args: {
    liquidationId: string;
    paymentMethodId: string | null;
    paymentMethodKind: string | null;
    paymentReference: string | null;
    proofPath: string | null;
    notes: string | null;
    totalCents: number | null;
    now: string;
    clientSubmittedAt: string | null;
    preserveExistingClaim?: boolean;
  },
): Promise<{ error: string | null }> {
  const { data: attached, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("id, amount_cents, kind")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", args.liquidationId)
    .eq("status", "attached");

  if (unitsError) {
    return { error: copy.liquidations.errors.confirm };
  }

  const unitIds = (attached ?? []).map((row) => row.id as string);
  if (unitIds.length === 0) {
    return { error: copy.liquidations.errors.noUnits };
  }

  const paidCents =
    args.totalCents ??
    (attached ?? []).reduce((sum, row) => sum + (row.amount_cents as number), 0);
  const cajaCreditCents = cajaCreditCentsFromUnits(
    (attached ?? []).map((row) => ({
      kind: row.kind as LiquidatableKind,
      amountCents: row.amount_cents as number,
    })),
  );

  const { error: payError } = await auth.supabase
    .from("liquidatable_units")
    .update({
      status: "liquidated",
      updated_at: args.now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", args.liquidationId)
    .in("id", unitIds);

  if (payError) {
    return { error: copy.liquidations.errors.confirm };
  }

  const updatePayload: Record<string, unknown> = {
    status: "completed",
    confirmed_at: args.now,
    confirmed_by: auth.user.id,
    total_cents: paidCents,
    updated_at: args.now,
  };
  if (!args.preserveExistingClaim) {
    updatePayload.client_payment_method_id = args.paymentMethodId;
    updatePayload.client_payment_method_kind = args.paymentMethodKind;
    updatePayload.client_payment_reference = args.paymentReference;
    updatePayload.client_payment_proof_path = args.proofPath;
    updatePayload.client_submitted_at = args.clientSubmittedAt;
    updatePayload.notes = args.notes;
  } else if (args.notes) {
    updatePayload.notes = args.notes;
  }

  const { error } = await auth.supabase
    .from("liquidations")
    .update(updatePayload)
    .eq("id", args.liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.confirm };
  }

  const caja = await creditCajaForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId: args.liquidationId,
    amountCents: cajaCreditCents,
  });
  if (caja.error) {
    console.error("[caja] credit after plan settlement failed:", caja.error);
  }

  const owe = await createOweLinesForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId: args.liquidationId,
    unitIds,
  });
  if (owe.error) {
    console.error("[owe-lines] create after plan settlement failed:", owe.error);
  }

  return { error: null };
}
