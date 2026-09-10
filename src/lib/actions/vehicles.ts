"use server";

import { revalidatePath } from "next/cache";

import { invalidateWorkshopCache } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import {
  WORKSHOP_MEDIA_BUCKET,
  vehicleCoverPath,
} from "@/lib/supabase/storage";
import { createClient } from "@/lib/supabase/server";
import {
  vehicleFormSchema,
  vehicleToColumns,
} from "@/lib/validations/vehicles";

function revalidateVehicleCaches(userId: string) {
  invalidateWorkshopCache(userId, "vehicles", "customers", "dashboard");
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

  revalidateVehicleCaches(auth.user.id);
  revalidatePath(routes.customers);
  revalidatePath(routes.customer(customerId));
  revalidatePath(routes.vehicles);
  return { id: data.id as string };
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

  revalidateVehicleCaches(auth.user.id);
  revalidatePath(routes.vehicles);
  revalidatePath(routes.vehicle(id));
  revalidatePath(routes.vehicleEdit(id));
  revalidatePath(routes.customer(existing.customer_id));
  return { id };
}

/**
 * Replace or remove the vehicle cover after the client image pipeline.
 * Never persists a path when Storage upload fails.
 */
export async function upsertVehicleCover(
  vehicleId: string,
  formData: FormData,
) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("vehicles")
    .select("id, customer_id, cover_image_path")
    .eq("id", vehicleId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.vehicles.errors.notFound };
  }

  const path = vehicleCoverPath(auth.user.id, vehicleId);
  const remove = formData.get("remove") === "true";
  const file = formData.get("file");

  if (remove) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([path]);
    const { error } = await auth.supabase
      .from("vehicles")
      .update({
        cover_image_path: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", vehicleId)
      .eq("user_id", auth.user.id);

    if (error) {
      return { error: copy.photos.errors.upload };
    }

    revalidateVehicleCaches(auth.user.id);
    revalidatePath(routes.vehicle(vehicleId));
    revalidatePath(routes.vehicleEdit(vehicleId));
    revalidatePath(routes.customer(existing.customer_id));
    revalidatePath(routes.vehicles);
    return { success: true as const };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { error: copy.photos.errors.notImage };
  }

  const { error: uploadError } = await auth.supabase.storage
    .from(WORKSHOP_MEDIA_BUCKET)
    .upload(path, file, {
      upsert: true,
      contentType: file.type || "image/jpeg",
      cacheControl: "3600",
    });

  if (uploadError) {
    return { error: copy.photos.errors.upload };
  }

  const { error } = await auth.supabase
    .from("vehicles")
    .update({
      cover_image_path: path,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vehicleId)
    .eq("user_id", auth.user.id);

  if (error) {
    await auth.supabase.storage.from(WORKSHOP_MEDIA_BUCKET).remove([path]);
    return { error: copy.photos.errors.upload };
  }

  revalidateVehicleCaches(auth.user.id);
  revalidatePath(routes.vehicle(vehicleId));
  revalidatePath(routes.vehicleEdit(vehicleId));
  revalidatePath(routes.customer(existing.customer_id));
  revalidatePath(routes.vehicles);
  return { success: true as const, path };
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

  revalidateVehicleCaches(auth.user.id);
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

  revalidateVehicleCaches(auth.user.id);
  revalidatePath(routes.vehicles);
  revalidatePath(routes.vehicle(id));
  revalidatePath(routes.customer(existing.customer_id));
  return { success: copy.vehicles.restored };
}
