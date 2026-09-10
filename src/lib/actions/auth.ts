"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { invalidateWorkshopCache, ALL_WORKSHOP_CACHE_SCOPES } from "@/lib/cache-tags";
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

async function ensureProfile(userId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").upsert(
    { id: userId },
    { onConflict: "id", ignoreDuplicates: true },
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

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  if (data.user) {
    await ensureProfile(data.user.id);
  }

  if (!data.session) {
    return { info: copy.auth.checkEmail };
  }

  revalidatePath("/", "layout");
  redirect(routes.home);
}

export async function signOut() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    invalidateWorkshopCache(user.id, ...ALL_WORKSHOP_CACHE_SCOPES);
  }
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
