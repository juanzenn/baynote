"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  customerFormSchema,
  customerToColumns,
} from "@/lib/validations/customers";

async function requireUser() {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig as string };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.unauthenticated as string };
  }

  return { supabase, user };
}

export async function createCustomer(input: unknown) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = customerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.customers.errors.save,
    };
  }

  const columns = customerToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("customers")
    .insert({
      user_id: auth.user.id,
      ...columns,
      status: "active",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.customers.errors.save };
  }

  revalidatePath(routes.customers);
  redirect(routes.customer(data.id));
}

export async function updateCustomer(id: string, input: unknown) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = customerFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.customers.errors.save,
    };
  }

  const columns = customerToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("customers")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.customers.errors.save };
  }

  revalidatePath(routes.customers);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.customerEdit(id));
  redirect(routes.customer(id));
}
