"use server";

import { revalidatePath } from "next/cache";

import { invalidateWorkshopCache } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  settingsToColumns,
  workshopSettingsSchema,
} from "@/lib/validations/settings";

export async function updateWorkshopSettings(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = workshopSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.settings.errors.save,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.unauthenticated };
  }

  const columns = settingsToColumns(parsed.data);
  const { error } = await supabase
    .from("profiles")
    .update({
      workshop_name: columns.workshopName || null,
      parts_markup_bps: columns.partsMarkupBps,
      default_labor_rate_cents: columns.defaultLaborRateCents,
    })
    .eq("id", user.id);

  if (error) {
    return { error: copy.settings.errors.save };
  }

  invalidateWorkshopCache(user.id, "profile", "dashboard");
  revalidatePath(routes.settings);
  revalidatePath(routes.home);
  revalidatePath("/", "layout");
  return { success: copy.settings.saved };
}
