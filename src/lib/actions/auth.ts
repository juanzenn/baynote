"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toSignupUserMetadata } from "../../../db/schema";
import { mapAuthError } from "@/lib/auth-errors";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validations/auth";
import { settingsToColumns } from "@/lib/validations/settings";

async function writeWorkshopProfile(
  userId: string,
  columns: ReturnType<typeof settingsToColumns>,
) {
  const supabase = await createClient();
  const meta = toSignupUserMetadata(columns);
  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
      workshop_name: meta.workshop_name || null,
      parts_markup_bps: meta.parts_markup_bps,
      default_labor_rate_cents: meta.default_labor_rate_cents,
    },
    { onConflict: "id" },
  );

  if (error && error.code !== "23505") {
    return error.message;
  }

  return null;
}

export async function signIn(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  revalidatePath("/", "layout");
  redirect(routes.home);
}

export async function signUp(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const columns = settingsToColumns({
    workshopName: parsed.data.workshopName,
    markupPercent: parsed.data.markupPercent,
    laborRateDollars: parsed.data.laborRateDollars,
  });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: toSignupUserMetadata(columns),
    },
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  // With a session, UPDATE the trigger-created row (do not insert-ignore).
  // Without a session (email confirm), handle_new_user reads raw_user_meta_data.
  if (data.session && data.user) {
    const profileError = await writeWorkshopProfile(data.user.id, columns);
    if (profileError) {
      return { error: copy.auth.errors.profileSave };
    }
  }

  if (!data.session) {
    return { info: copy.auth.checkEmail };
  }

  revalidatePath("/", "layout");
  redirect(routes.home);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(routes.signIn);
}

export async function changePassword(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: copy.auth.errors.unauthenticated };
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyError) {
    return { error: copy.settings.errors.currentPassword };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  return { success: copy.settings.passwordChanged };
}
