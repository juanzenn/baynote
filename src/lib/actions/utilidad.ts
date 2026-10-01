"use server";

import { revalidatePath } from "next/cache";

import { debitCajaPayout } from "@/lib/caja";
import { utilidadAvailableCents } from "@/lib/calculations/utilidad";
import { copy } from "@/lib/copy";
import type { PaymentMethodKind } from "@/lib/economics-types";
import { getUnpaidPersonPayablesCents } from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import {
  withdrawUtilidadSchema,
  withdrawUtilidadToCents,
} from "@/lib/validations/utilidad";
import { requireWorkshopOwner } from "@/lib/workshop";
import { cajaBalanceCents } from "@/lib/calculations/caja";

function revalidateUtilidadPaths() {
  revalidatePath(routes.caja);
  revalidatePath(routes.utilidad);
  revalidatePath(routes.resumen);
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

  const { data: amountRows, error: amountError } = await auth.supabase
    .from("caja_movements")
    .select("direction, amount_cents")
    .eq("workshop_id", auth.workshopId);

  if (amountError) {
    return { error: copy.utilidad.errors.load };
  }

  const balance = cajaBalanceCents(
    (amountRows ?? []).map((row) => ({
      direction: row.direction as "credit" | "debit",
      amountCents: row.amount_cents as number,
    })),
  );
  const reserved = await getUnpaidPersonPayablesCents();
  const available = utilidadAvailableCents({
    cajaBalanceCents: balance,
    unpaidPersonPayablesCents: reserved,
  });

  if (amountCents > available) {
    return { error: copy.utilidad.errors.overAvailable };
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

  const debit = await debitCajaPayout(auth.supabase, {
    workshopId: auth.workshopId,
    createdBy: auth.user.id,
    kind: "utilidad_retiro",
    amountCents,
    notes,
  });

  if (debit.error || !debit.movementId) {
    return { error: debit.error ?? copy.utilidad.errors.withdraw };
  }

  revalidateUtilidadPaths();
  return { success: copy.utilidad.withdrawn };
}
