"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  paymentMethodFormSchema,
  paymentMethodToColumns,
} from "@/lib/validations/payment-methods";
import { requireWorkshopOwner } from "@/lib/workshop";

export async function upsertWorkshopPaymentMethod(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = paymentMethodFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.paymentMethods.errors.save,
    };
  }

  const columns = paymentMethodToColumns(parsed.data);
  const { data: existing } = await auth.supabase
    .from("workshop_payment_methods")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("kind", parsed.data.kind)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await auth.supabase
      .from("workshop_payment_methods")
      .update({
        enabled: parsed.data.enabled,
        ...columns,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("workshop_id", auth.workshopId);
    if (error) {
      return { error: copy.paymentMethods.errors.save };
    }
  } else {
    const { error } = await auth.supabase.from("workshop_payment_methods").insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      kind: parsed.data.kind,
      enabled: parsed.data.enabled,
      ...columns,
    });
    if (error) {
      return {
        error: `${copy.paymentMethods.errors.save} (${error.message})`,
      };
    }
  }

  revalidatePath(routes.settings);
  revalidatePath(routes.settingsSection("pagos"));
  revalidatePath(routes.liquidations);
  return { success: copy.paymentMethods.saved };
}
