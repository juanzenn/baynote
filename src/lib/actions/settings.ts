"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  settingsToColumns,
  workshopSettingsSchema,
} from "@/lib/validations/settings";
import { requireWorkshopOwner } from "@/lib/workshop";

export async function updateWorkshopSettings(input: unknown) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = workshopSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.settings.errors.save,
    };
  }

  const columns = settingsToColumns(parsed.data);
  const { error } = await auth.supabase
    .from("workshops")
    .update({
      name: columns.workshopName || null,
      parts_markup_bps: columns.partsMarkupBps,
      default_labor_rate_cents: columns.defaultLaborRateCents,
    })
    .eq("id", auth.workshopId);

  if (error) {
    return { error: copy.settings.errors.save };
  }

  revalidatePath(routes.settings);
  revalidatePath("/", "layout");
  return { success: copy.settings.saved };
}
