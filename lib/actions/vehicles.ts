"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  vehicleFormSchema,
  vehicleToColumns,
} from "@/lib/validations/vehicles";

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

function uniqueConstraintError(message: string | undefined) {
  const text = message?.toLowerCase() ?? "";
  if (text.includes("vehicles_registration_per_user") || text.includes("registration")) {
    return copy.vehicles.errors.registrationTaken;
  }
  if (text.includes("vehicles_vin_per_user") || text.includes("vin")) {
    return copy.vehicles.errors.vinTaken;
  }
  return null;
}

export async function createVehicle(customerId: string, input: unknown) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = vehicleFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.vehicles.errors.save,
    };
  }

  const { data: customer, error: customerError } = await auth.supabase
    .from("customers")
    .select("id, status")
    .eq("id", customerId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (customerError || !customer) {
    return { error: copy.customers.errors.notFound };
  }

  if (customer.status === "archived") {
    return { error: copy.vehicles.errors.customerArchived };
  }

  const columns = vehicleToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("vehicles")
    .insert({
      user_id: auth.user.id,
      customer_id: customerId,
      ...columns,
      status: "active",
      archived_via_customer: false,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      error: uniqueConstraintError(error?.message) ?? copy.vehicles.errors.save,
    };
  }

  revalidatePath(routes.customers);
  revalidatePath(routes.customer(customerId));
  revalidatePath(routes.vehicles);
  redirect(routes.vehicle(data.id));
}

export async function updateVehicle(id: string, input: unknown) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = vehicleFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.vehicles.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("vehicles")
    .select("id, customer_id")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.vehicles.errors.notFound };
  }

  const columns = vehicleToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("vehicles")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return {
      error: uniqueConstraintError(error.message) ?? copy.vehicles.errors.save,
    };
  }

  revalidatePath(routes.vehicles);
  revalidatePath(routes.vehicle(id));
  revalidatePath(routes.vehicleEdit(id));
  revalidatePath(routes.customer(existing.customer_id));
  redirect(routes.vehicle(id));
}

export async function archiveVehicle(id: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("vehicles")
    .select("id, customer_id")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.vehicles.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("vehicles")
    .update({
      status: "archived",
      archived_via_customer: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.vehicles.errors.archive };
  }

  revalidatePath(routes.vehicles);
  revalidatePath(routes.vehicle(id));
  revalidatePath(routes.customer(existing.customer_id));
  return { success: copy.vehicles.archived };
}

export async function restoreVehicle(id: string) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("vehicles")
    .select("id, customer_id")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.vehicles.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("vehicles")
    .update({
      status: "active",
      archived_via_customer: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    return { error: copy.vehicles.errors.restore };
  }

  revalidatePath(routes.vehicles);
  revalidatePath(routes.vehicle(id));
  revalidatePath(routes.customer(existing.customer_id));
  return { success: copy.vehicles.restored };
}
