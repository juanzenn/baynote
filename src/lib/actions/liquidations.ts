"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { createLiquidationBatchSchema } from "@/lib/validations/payment-methods";
import { requireWorkshopOwner } from "@/lib/workshop";

export async function createLiquidationBatch(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = createLiquidationBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.liquidations.errors.save,
    };
  }

  const { customerId, unitIds, paymentMethodId, paymentReference, paidAt, notes } =
    parsed.data;

  const { data: method, error: methodError } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id, kind, enabled")
    .eq("id", paymentMethodId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (methodError || !method || !method.enabled) {
    return { error: copy.liquidations.errors.paymentMethod };
  }

  const { data: units, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select("id, customer_id, amount_cents, status")
    .eq("workshop_id", auth.workshopId)
    .in("id", unitIds);

  if (unitsError || !units || units.length !== unitIds.length) {
    return { error: copy.liquidations.errors.notOpen };
  }

  if (units.some((unit) => unit.status !== "open")) {
    return { error: copy.liquidations.errors.notOpen };
  }

  if (units.some((unit) => unit.customer_id !== customerId)) {
    return { error: copy.liquidations.errors.crossClient };
  }

  const totalCents = units.reduce(
    (sum, unit) => sum + (unit.amount_cents as number),
    0,
  );

  if (totalCents <= 0) {
    return { error: copy.liquidations.errors.unitsRequired };
  }

  const { data: batch, error: batchError } = await auth.supabase
    .from("liquidation_batches")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      customer_id: customerId,
      payment_method_id: method.id,
      payment_method_kind: method.kind,
      payment_reference: paymentReference || null,
      paid_at: paidAt,
      notes: notes?.trim() ? notes.trim() : null,
      total_cents: totalCents,
    })
    .select("id")
    .single();

  if (batchError || !batch) {
    return { error: copy.liquidations.errors.save };
  }

  const { error: updateError } = await auth.supabase
    .from("liquidatable_units")
    .update({
      status: "liquidated",
      liquidation_batch_id: batch.id,
      updated_at: new Date().toISOString(),
    })
    .eq("workshop_id", auth.workshopId)
    .eq("status", "open")
    .in("id", unitIds);

  if (updateError) {
    await auth.supabase
      .from("liquidation_batches")
      .delete()
      .eq("id", batch.id)
      .eq("workshop_id", auth.workshopId);
    return { error: copy.liquidations.errors.save };
  }

  revalidatePath(routes.liquidations);
  return { id: batch.id as string, success: copy.liquidations.success };
}
