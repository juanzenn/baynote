"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import type { PaymentMethodKind } from "@/lib/economics-types";
import { routes } from "@/lib/routes";
import {
  withdrawUtilidadSchema,
  withdrawUtilidadToCents,
} from "@/lib/validations/utilidad";
import { requireWorkshopOwner } from "@/lib/workshop";

function revalidateUtilidadPaths() {
  revalidatePath(routes.caja);
  revalidatePath(routes.utilidad);
  revalidatePath(routes.resumen);
}

function mapWithdrawError(message: string | undefined): string {
  const text = message ?? "";
  if (text.includes("over_available")) {
    return copy.utilidad.errors.overAvailable;
  }
  if (text.includes("invalid_amount")) {
    return copy.utilidad.errors.amount;
  }
  return copy.utilidad.errors.withdraw;
}

export async function withdrawUtilidad(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = withdrawUtilidadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.utilidad.errors.withdraw,
    };
  }

  const amountCents = withdrawUtilidadToCents(parsed.data);
  if (amountCents == null || amountCents <= 0) {
    return { error: copy.utilidad.errors.amount };
  }

  const { data: method, error: methodError } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id, kind, enabled, banco, telefono, email")
    .eq("id", parsed.data.destinationId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (methodError || !method || !method.enabled) {
    return { error: copy.oweLines.errors.destination };
  }

  const destinationKind = method.kind as PaymentMethodKind;
  const destinationNotes = `${copy.paymentMethods.kinds[destinationKind]}${
    method.banco ? ` · ${method.banco}` : ""
  }`;
  const notes = [
    destinationNotes,
    parsed.data.notes?.trim() || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const { data: movementId, error } = await auth.supabase.rpc(
    "withdraw_utilidad",
    {
      p_workshop_id: auth.workshopId,
      p_amount_cents: amountCents,
      p_notes: notes || null,
    },
  );

  if (error || !movementId) {
    return { error: mapWithdrawError(error?.message) };
  }

  revalidateUtilidadPaths();
  return { success: copy.utilidad.withdrawn };
}
