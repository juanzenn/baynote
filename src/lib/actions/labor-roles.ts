"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  laborRoleFormSchema,
  laborRoleToColumns,
} from "@/lib/validations/labor-roles";
import { requireWorkshopOwner } from "@/lib/workshop";

function revalidateSettings() {
  revalidatePath(routes.settings);
}

export async function createLaborRole(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborRoleFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.laborRoles.errors.save,
    };
  }

  const columns = laborRoleToColumns(parsed.data);
  const { data, error } = await auth.supabase
    .from("labor_roles")
    .insert({
      workshop_id: auth.workshopId,
      created_by: auth.user.id,
      status: "active",
      ...columns,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.laborRoles.errors.save };
  }

  revalidateSettings();
  return { id: data.id as string, success: copy.laborRoles.saved };
}

export async function updateLaborRole(roleId: string, input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = laborRoleFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.laborRoles.errors.save,
    };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_roles")
    .select("id")
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.laborRoles.errors.notFound };
  }

  const columns = laborRoleToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("labor_roles")
    .update({
      ...columns,
      updated_at: new Date().toISOString(),
    })
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.laborRoles.errors.save };
  }

  revalidateSettings();
  return { id: roleId, success: copy.laborRoles.saved };
}

export async function archiveLaborRole(roleId: string) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_roles")
    .select("id")
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.laborRoles.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("labor_roles")
    .update({
      status: "archived",
      updated_at: new Date().toISOString(),
    })
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.laborRoles.errors.archive };
  }

  revalidateSettings();
  return { success: copy.laborRoles.archived };
}

export async function restoreLaborRole(roleId: string) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing, error: existingError } = await auth.supabase
    .from("labor_roles")
    .select("id")
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (existingError || !existing) {
    return { error: copy.laborRoles.errors.notFound };
  }

  const { error } = await auth.supabase
    .from("labor_roles")
    .update({
      status: "active",
      updated_at: new Date().toISOString(),
    })
    .eq("id", roleId)
    .eq("workshop_id", auth.workshopId);

  if (error) {
    return { error: copy.laborRoles.errors.restore };
  }

  revalidateSettings();
  return { success: copy.laborRoles.restored };
}
