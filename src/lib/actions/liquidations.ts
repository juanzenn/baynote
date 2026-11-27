"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { creditCajaForLiquidation } from "@/lib/caja";
import { createOweLinesForLiquidation } from "@/lib/owe-lines-create";
import { cajaCreditCentsFromUnits } from "@/lib/calculations/caja";
import { copy } from "@/lib/copy";
import type { LiquidatableKind } from "@/lib/economics-types";
import {
  getProofFileFromFormData,
  proofFileBytes,
} from "@/lib/images/proof-file";
import { attachFreeUnitsToLiquidation } from "@/lib/liquidatable-sync";
import { markLiquidationCancelled } from "@/lib/liquidation-cancel";
import {
  canDiscardLiquidation,
  openLiquidationStatuses,
} from "@/lib/liquidation-discard";
import {
  cancelOpenInstallments,
  settlePaymentPlan,
} from "@/lib/payment-plans";
import { routes } from "@/lib/routes";
import {
  isLiquidationPaymentProofPath,
  liquidationPaymentProofPath,
  WORKSHOP_MEDIA_BUCKET,
} from "@/lib/supabase/storage";
import {
  confirmLiquidationSchema,
  createLiquidationSchema,
  reportManualPaymentSchema,
  sendLiquidationSchema,
} from "@/lib/validations/liquidations";
import { requireWorkshopManager } from "@/lib/workshop";

async function settleActivePlanIfAny(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    liquidationId: string;
    now: string;
    reason: string;
  },
) {
  const { data: plan } = await supabase
    .from("liquidation_payment_plans")
    .select("id")
    .eq("workshop_id", args.workshopId)
    .eq("liquidation_id", args.liquidationId)
    .eq("status", "active")
    .maybeSingle();

  if (!plan?.id) {
    return { hadPlan: false as const, error: null };
  }

  const cancelled = await cancelOpenInstallments(supabase, {
    workshopId: args.workshopId,
    planId: plan.id as string,
    reason: args.reason,
    now: args.now,
  });
  if (cancelled.error) {
    return { hadPlan: true as const, error: cancelled.error };
  }

  const settled = await settlePaymentPlan(supabase, {
    workshopId: args.workshopId,
    planId: plan.id as string,
    now: args.now,
  });
  if (settled.error) {
    return { hadPlan: true as const, error: settled.error };
  }

  return { hadPlan: true as const, error: null };
}

function revalidateLiquidationPaths(id?: string) {
  revalidatePath(routes.liquidations);
  revalidatePath(routes.caja);
  if (id) {
    revalidatePath(routes.liquidation(id));
  }
}

export async function createLiquidation(input: unknown) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = createLiquidationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.liquidations.errors.create,
    };
  }

  const { data: customer, error: customerError } = await auth.supabase
    .from("customers")
    .select("id")
    .eq("id", parsed.data.customerId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (customerError || !customer) {
    return { error: copy.liquidations.errors.customer };
  }

  const { data: existingOpen } = await auth.supabase
    .from("liquidations")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("customer_id", parsed.data.customerId)
    .in("status", [...openLiquidationStatuses])
    .maybeSingle();

  if (existingOpen?.id) {
    return { error: copy.liquidations.errors.alreadyOpen };
  }

  const { data, error } = await auth.supabase
    .from("liquidations")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      customer_id: parsed.data.customerId,
      status: "in_progress",
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      error: `${copy.liquidations.errors.create}${error?.message ? ` (${error.message})` : ""}`,
    };
  }

  try {
    await attachFreeUnitsToLiquidation(auth.supabase, {
      workshopId: auth.workshopId,
      customerId: parsed.data.customerId,
      liquidationId: data.id as string,
    });
  } catch (attachError) {
    console.error(
      "[liquidations] attach free units failed:",
      attachError instanceof Error ? attachError.message : attachError,
    );
  }

  revalidateLiquidationPaths(data.id as string);
  return { id: data.id as string, success: copy.liquidations.created };
}

export async function sendLiquidationForPayment(
  liquidationId: string,
  input: unknown,
) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = sendLiquidationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.liquidations.errors.selectUnits,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (existing.status !== "in_progress") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: attached, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "attached");

  if (unitsError) {
    return { error: copy.liquidations.errors.send };
  }

  const attachedIds = new Set((attached ?? []).map((row) => row.id as string));
  const selected = parsed.data.unitIds.filter((id) => attachedIds.has(id));
  if (selected.length === 0) {
    return { error: copy.liquidations.errors.selectUnits };
  }

  const selectedSet = new Set(selected);
  const releaseIds = [...attachedIds].filter((id) => !selectedSet.has(id));
  const now = new Date().toISOString();

  if (releaseIds.length > 0) {
    const { error: releaseError } = await auth.supabase
      .from("liquidatable_units")
      .update({
        status: "free",
        liquidation_id: null,
        updated_at: now,
      })
      .eq("workshop_id", auth.workshopId)
      .in("id", releaseIds);

    if (releaseError) {
      return { error: copy.liquidations.errors.send };
    }
  }

  const { error } = await auth.supabase
    .from("liquidations")
    .update({
      status: "waiting_on_payment",
      updated_at: now,
    })
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.send };
  }

  revalidateLiquidationPaths(liquidationId);
  return { success: copy.liquidations.sent };
}

export async function discardLiquidation(liquidationId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status, client_payment_proof_path")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (!canDiscardLiquidation(existing.status as string)) {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const now = new Date().toISOString();
  const settled = await settleActivePlanIfAny(auth.supabase, {
    workshopId: auth.workshopId,
    liquidationId,
    now,
    reason: copy.liquidations.plan.cancelledReasonDiscard,
  });
  if (settled.error) {
    return { error: copy.liquidations.errors.discard };
  }

  const { error: releaseError } = await auth.supabase
    .from("liquidatable_units")
    .update({
      status: "free",
      liquidation_id: null,
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "attached");

  if (releaseError) {
    return { error: copy.liquidations.errors.discard };
  }

  const proofPath =
    typeof existing.client_payment_proof_path === "string"
      ? existing.client_payment_proof_path
      : null;

  const cancelled = await markLiquidationCancelled(auth.supabase, {
    workshopId: auth.workshopId,
    liquidationId,
    extra: {
      client_payment_method_id: null,
      client_payment_method_kind: null,
      client_payment_reference: null,
      client_payment_proof_path: null,
      client_submitted_at: null,
    },
  });

  if (cancelled.error) {
    return { error: copy.liquidations.errors.discard };
  }

  if (proofPath) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
  }

  revalidateLiquidationPaths(liquidationId);
  return { success: copy.liquidations.discarded };
}

export async function reopenLiquidation(liquidationId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status, customer_id")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (existing.status !== "waiting_on_payment") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: activePlan } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "active")
    .maybeSingle();

  if (activePlan?.id) {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { error } = await auth.supabase
    .from("liquidations")
    .update({
      status: "in_progress",
      updated_at: new Date().toISOString(),
    })
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.reopen };
  }

  try {
    await attachFreeUnitsToLiquidation(auth.supabase, {
      workshopId: auth.workshopId,
      customerId: existing.customer_id as string,
      liquidationId,
    });
  } catch (attachError) {
    console.error(
      "[liquidations] reattach after reopen failed:",
      attachError instanceof Error ? attachError.message : attachError,
    );
  }

  revalidateLiquidationPaths(liquidationId);
  return { success: copy.liquidations.reopened };
}

export async function returnLiquidationToWaiting(liquidationId: string) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status, client_payment_proof_path")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (existing.status !== "in_review") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const proofPath =
    typeof existing.client_payment_proof_path === "string"
      ? existing.client_payment_proof_path
      : null;

  const { error } = await auth.supabase
    .from("liquidations")
    .update({
      status: "waiting_on_payment",
      client_payment_method_id: null,
      client_payment_method_kind: null,
      client_payment_reference: null,
      client_payment_proof_path: null,
      client_submitted_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.return };
  }

  if (proofPath) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
  }

  revalidateLiquidationPaths(liquidationId);
  return { success: copy.liquidations.returned };
}

export async function confirmLiquidation(
  liquidationId: string,
  input: unknown,
) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = confirmLiquidationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.liquidations.errors.confirm,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (existing.status !== "in_review") {
    return { error: copy.liquidations.errors.wrongStatus };
  }

  const { data: attached, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("id, amount_cents, kind")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "attached");

  if (unitsError) {
    return { error: copy.liquidations.errors.confirm };
  }

  const attachedIds = new Set((attached ?? []).map((row) => row.id as string));
  const selected = parsed.data.unitIds.filter((id) => attachedIds.has(id));
  if (selected.length === 0) {
    return { error: copy.liquidations.errors.selectUnits };
  }

  const { data: activePlan } = await auth.supabase
    .from("liquidation_payment_plans")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "active")
    .maybeSingle();

  // With an active payment plan, remainder settlement keeps every attached
  // unit (do not release unpaid lines to free — #191).
  const selectedSet = new Set(activePlan?.id ? [...attachedIds] : selected);
  const selectedUnits = (attached ?? []).filter((row) =>
    selectedSet.has(row.id as string),
  );
  const paidUnitIds = selectedUnits.map((row) => row.id as string);
  const paidCents = selectedUnits.reduce(
    (sum, row) => sum + (row.amount_cents as number),
    0,
  );
  const cajaCreditCents = cajaCreditCentsFromUnits(
    selectedUnits.map((row) => ({
      kind: row.kind as LiquidatableKind,
      amountCents: row.amount_cents as number,
    })),
  );

  const releaseIds = activePlan?.id
    ? []
    : (attached ?? [])
        .map((row) => row.id as string)
        .filter((id) => !selectedSet.has(id));

  const now = new Date().toISOString();

  if (activePlan?.id) {
    const settled = await settleActivePlanIfAny(auth.supabase, {
      workshopId: auth.workshopId,
      liquidationId,
      now,
      reason: copy.liquidations.plan.cancelledReasonRemainder,
    });
    if (settled.error) {
      return { error: copy.liquidations.errors.confirm };
    }
  }

  const { error: payError } = await auth.supabase
    .from("liquidatable_units")
    .update({
      status: "liquidated",
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .in("id", paidUnitIds);

  if (payError) {
    return { error: copy.liquidations.errors.confirm };
  }

  if (releaseIds.length > 0) {
    const { error: releaseError } = await auth.supabase
      .from("liquidatable_units")
      .update({
        status: "free",
        liquidation_id: null,
        updated_at: now,
      })
      .eq("workshop_id", auth.workshopId)
      .in("id", releaseIds);

    if (releaseError) {
      return { error: copy.liquidations.errors.confirm };
    }
  }

  const { error } = await auth.supabase
    .from("liquidations")
    .update({
      status: "completed",
      confirmed_at: now,
      confirmed_by: auth.user.id,
      total_cents: paidCents,
      notes: parsed.data.notes?.trim() || null,
      updated_at: now,
    })
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.liquidations.errors.confirm };
  }

  // Side effect: liquidación is already completed. Non-unique failures are
  // logged; backfill heals any missed credits / owe lines.
  const caja = await creditCajaForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId,
    amountCents: cajaCreditCents,
  });
  if (caja.error) {
    console.error("[caja] credit after confirm failed:", caja.error);
  }

  const owe = await createOweLinesForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId,
    unitIds: paidUnitIds,
  });
  if (owe.error) {
    console.error("[owe-lines] create after confirm failed:", owe.error);
  }

  revalidateLiquidationPaths(liquidationId);
  return { success: copy.liquidations.confirmed };
}

/**
 * Owner self-reports payment while waiting on the client (skips in_review).
 * Liquidates every attached unit and completes the liquidación.
 * Requires a payment screenshot for every method.
 */
export async function reportManualPayment(
  liquidationId: string,
  formData: FormData,
) {
  const auth = await requireWorkshopManager();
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

  const { data: existing, error: existingError } = await auth.supabase
    .from("liquidations")
    .select("id, status")
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.liquidations.errors.notFound };
  }
  if (existing.status !== "waiting_on_payment") {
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
      "[liquidations] manual proof upload failed:",
      uploadError.message,
    );
    return { error: copy.liquidations.public.errors.proof };
  }

  const { data: attached, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("id, amount_cents, kind")
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .eq("status", "attached");

  if (unitsError) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.reportManual };
  }

  const unitIds = (attached ?? []).map((row) => row.id as string);
  if (unitIds.length === 0) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.noUnits };
  }

  const paidCents = (attached ?? []).reduce(
    (sum, row) => sum + (row.amount_cents as number),
    0,
  );
  const cajaCreditCents = cajaCreditCentsFromUnits(
    (attached ?? []).map((row) => ({
      kind: row.kind as LiquidatableKind,
      amountCents: row.amount_cents as number,
    })),
  );
  const now = new Date().toISOString();

  const settled = await settleActivePlanIfAny(auth.supabase, {
    workshopId: auth.workshopId,
    liquidationId,
    now,
    reason: copy.liquidations.plan.cancelledReasonFull,
  });
  if (settled.error) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.reportManual };
  }

  const { error: payError } = await auth.supabase
    .from("liquidatable_units")
    .update({
      status: "liquidated",
      updated_at: now,
    })
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", liquidationId)
    .in("id", unitIds);

  if (payError) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.reportManual };
  }

  const { error } = await auth.supabase
    .from("liquidations")
    .update({
      status: "completed",
      client_payment_method_id: method.id as string,
      client_payment_method_kind: method.kind as string,
      client_payment_reference: reference || null,
      client_payment_proof_path: proofPath,
      client_submitted_at: now,
      confirmed_at: now,
      confirmed_by: auth.user.id,
      total_cents: paidCents,
      notes: parsed.data.notes?.trim() || null,
      updated_at: now,
    })
    .eq("id", liquidationId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([proofPath]);
    return { error: copy.liquidations.errors.reportManual };
  }

  const caja = await creditCajaForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId,
    amountCents: cajaCreditCents,
  });
  if (caja.error) {
    console.error("[caja] credit after manual report failed:", caja.error);
  }

  const owe = await createOweLinesForLiquidation(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    liquidationId,
    unitIds,
  });
  if (owe.error) {
    console.error("[owe-lines] create after manual report failed:", owe.error);
  }

  revalidateLiquidationPaths(liquidationId);
  return {
    success: settled.hadPlan
      ? copy.liquidations.plan.reportedFull
      : copy.liquidations.reportedManual,
  };
}
