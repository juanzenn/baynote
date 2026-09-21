"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  paymentMethodsBatchSchema,
  paymentMethodToColumns,
  type PaymentMethodFormValues,
} from "@/lib/validations/payment-methods";
import { requireWorkshopOwner } from "@/lib/workshop";

async function upsertOne(
  auth: Exclude<Awaited<ReturnType<typeof requireWorkshopOwner>>, { error: string }>,
  values: PaymentMethodFormValues,
) {
  const columns = paymentMethodToColumns(values);
  const { data: existing } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("kind", values.kind)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await auth.supabase
      .from("workshop_payment_methods")
      .update({
        enabled: values.enabled,
        ...columns,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("workshop_id", auth.workshopId);
    return error;
  }

  const { error } = await auth.supabase.from("workshop_payment_methods").insert({
    workshop_id: auth.workshopId,
    created_by: auth.user.id,
    kind: values.kind,
    enabled: values.enabled,
    ...columns,
  });
  return error;
}

export async function upsertWorkshopPaymentMethods(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = paymentMethodsBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.paymentMethods.errors.save,
    };
  }

  for (const values of parsed.data.methods) {
    const error = await upsertOne(auth, values);
    if (error) {
      return {
        error: `${copy.paymentMethods.errors.save} (${error.message})`,
      };
    }
  }

  revalidatePath(routes.settings);
  revalidatePath(routes.settingsSection("pagos"));
  return { success: copy.paymentMethods.saved };
}
