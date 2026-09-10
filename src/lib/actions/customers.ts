"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { invalidateWorkshopCache } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  customerFormSchema,
  customerToColumns,
} from "@/lib/validations/customers";

function revalidateCustomerCaches(userId: string) {
  invalidateWorkshopCache(userId, "customers", "vehicles", "dashboard");
  revalidatePath(routes.customers);
  revalidatePath(routes.home);
}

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

  revalidateCustomerCaches(auth.user.id);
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

  revalidateCustomerCaches(auth.user.id);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.customerEdit(id));
  redirect(routes.customer(id));
}

export async function archiveCustomer(id: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const now = new Date().toISOString();

  const { error: vehiclesError } = await auth.supabase
    .from("vehicles")
    .update({
      status: "archived",
      archived_via_customer: true,
      updated_at: now,
    })
    .eq("user_id", auth.user.id)
    .eq("customer_id", id)
    .eq("status", "active");

  if (vehiclesError) {
    return { error: copy.customers.errors.archive };
  }

  const { error } = await auth.supabase
    .from("customers")
    .update({
      status: "archived",
      updated_at: now,
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.customers.errors.archive };
  }

  revalidateCustomerCaches(auth.user.id);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.vehicles);
  return { success: copy.customers.archived };
}

export async function restoreCustomer(id: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const now = new Date().toISOString();

  const { error: vehiclesError } = await auth.supabase
    .from("vehicles")
    .update({
      status: "active",
      archived_via_customer: false,
      updated_at: now,
    })
    .eq("user_id", auth.user.id)
    .eq("customer_id", id)
    .eq("archived_via_customer", true);

  if (vehiclesError) {
    return { error: copy.customers.errors.restore };
  }

  const { error } = await auth.supabase
    .from("customers")
    .update({
      status: "active",
      updated_at: now,
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.customers.errors.restore };
  }

  revalidateCustomerCaches(auth.user.id);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.vehicles);
  return { success: copy.customers.restored };
}
