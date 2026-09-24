"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { updateWorkshopData } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  customerFormSchema,
  customerToColumns,
} from "@/lib/validations/customers";
import { requireWorkshop } from "@/lib/workshop";

export async function createCustomer(input: unknown) {
  const auth = await requireWorkshop();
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
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      ...columns,
      status: "active",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.customers.errors.save };
  }

  updateWorkshopData(auth.workshopId, "customers");
  revalidatePath(routes.customers);
  redirect(routes.customer(data.id));
}

export async function updateCustomer(id: string, input: unknown) {
  const auth = await requireWorkshop();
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
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.customers.errors.save };
  }

  updateWorkshopData(auth.workshopId, "customers");
  revalidatePath(routes.customers);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.customerEdit(id));
  redirect(routes.customer(id));
}

export async function archiveCustomer(id: string) {
  const auth = await requireWorkshop();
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
    .eq("workshop_id", auth.workshopId)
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
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.customers.errors.archive };
  }

  updateWorkshopData(
    auth.workshopId,
    "customers",
    "vehicles",
    "upcoming",
  );
  revalidatePath(routes.customers);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.vehicles);
  return { success: copy.customers.archived };
}

export async function restoreCustomer(id: string) {
  const auth = await requireWorkshop();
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
    .eq("workshop_id", auth.workshopId)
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
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.customers.errors.restore };
  }

  updateWorkshopData(
    auth.workshopId,
    "customers",
    "vehicles",
    "upcoming",
  );
  revalidatePath(routes.customers);
  revalidatePath(routes.customer(id));
  revalidatePath(routes.vehicles);
  return { success: copy.customers.restored };
}
