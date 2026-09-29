"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  paymentMethodToColumns,
  type PaymentMethodFormValues,
} from "@/lib/validations/payment-methods";
import { memberPaymentMethodsSchema } from "@/lib/validations/member-payment-methods";
import { requireWorkshopOwner } from "@/lib/workshop";

async function assertWorkshopMember(
  auth: Exclude<Awaited<ReturnType<typeof requireWorkshopOwner>>, { error: string }>,
  memberUserId: string,
) {
  const { data, error } = await auth.supabase
    .from("workshop_members")
    .select("user_id")
    .eq("workshop_id", auth.workshopId)
    .eq("user_id", memberUserId)
    .maybeSingle();

  if (error || !data) {
    return false;
  }
  return true;
}

async function upsertOne(
  auth: Exclude<Awaited<ReturnType<typeof requireWorkshopOwner>>, { error: string }>,
  memberUserId: string,
  values: PaymentMethodFormValues,
) {
  const columns = paymentMethodToColumns(values);
  const { data: existing } = await auth.supabase
    .from("member_payment_methods")
    .select("id")
    .eq("workshop_id", auth.workshopId)
    .eq("member_user_id", memberUserId)
    .eq("kind", values.kind)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await auth.supabase
      .from("member_payment_methods")
      .update({
        enabled: values.enabled,
        ...columns,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("workshop_id", auth.workshopId);
    return error;
  }

  const { error } = await auth.supabase.from("member_payment_methods").insert({
    workshop_id: auth.workshopId,
    created_by: auth.user.id,
    member_user_id: memberUserId,
    kind: values.kind,
    enabled: values.enabled,
    ...columns,
  });
  return error;
}

export async function upsertMemberPaymentMethods(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = memberPaymentMethodsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? copy.destinos.errors.save,
    };
  }

  const memberOk = await assertWorkshopMember(
    auth,
    parsed.data.memberUserId,
  );
  if (!memberOk) {
    return { error: copy.destinos.errors.member };
  }

  for (const values of parsed.data.methods) {
    const error = await upsertOne(auth, parsed.data.memberUserId, values);
    if (error) {
      return {
        error: `${copy.destinos.errors.save} (${error.message})`,
      };
    }
  }

  revalidatePath(routes.destinos);
  revalidatePath(routes.destinoMember(parsed.data.memberUserId));
  return { success: copy.destinos.saved };
}
