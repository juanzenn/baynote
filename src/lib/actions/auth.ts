"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { toSignupUserMetadata } from "../../../db/schema";
import { acceptPendingInviteFromMetadata } from "@/lib/actions/invite";
import { mapAuthError } from "@/lib/auth-errors";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { routes } from "@/lib/routes";
import { siteOrigin } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  signInSchema,
  signUpSchema,
  updateDisplayNameSchema,
  updatePasswordSchema,
} from "@/lib/validations/auth";
import { settingsToColumns } from "@/lib/validations/settings";
import { requireUser } from "@/lib/workshop";

async function writeSoloSignup(
  userId: string,
  displayName: string,
  email: string | undefined,
  columns: ReturnType<typeof settingsToColumns>,
) {
  const supabase = await createClient();
  const meta = toSignupUserMetadata({
    displayName,
    ...columns,
  });

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: userId,
      display_name: meta.display_name,
      email: email ?? null,
    },
    { onConflict: "id" },
  );

  if (profileError && profileError.code !== "23505") {
    return profileError.message;
  }

  // Trigger may have created workshop already; update economics/name from form.
  const { data: membership } = await supabase
    .from("workshop_members")
    .select("workshop_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (membership?.workshop_id) {
    const { error: workshopError } = await supabase
      .from("workshops")
      .update({
        name: meta.workshop_name || null,
        parts_markup_bps: meta.parts_markup_bps,
        default_labor_rate_cents: meta.default_labor_rate_cents,
      })
      .eq("id", membership.workshop_id);

    if (workshopError) {
      return workshopError.message;
    }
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

  await acceptPendingInviteFromMetadata();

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
      data: toSignupUserMetadata({
        displayName: parsed.data.displayName,
        ...columns,
      }),
    },
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  if (data.session && data.user) {
    const profileError = await writeSoloSignup(
      data.user.id,
      parsed.data.displayName,
      data.user.email ?? parsed.data.email,
      columns,
    );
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

export async function updateDisplayName(input: unknown) {
  const auth = await requireUser();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = updateDisplayNameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? copy.settings.errors.save,
    };
  }

  const { error } = await auth.supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", auth.user.id);

  if (error) {
    return { error: copy.settings.errors.save };
  }

  revalidatePath(routes.settings);
  revalidatePath("/", "layout");
  return { success: copy.settings.displayNameSaved };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(routes.signIn);
}

export async function requestPasswordReset(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const redirectTo = new URL(routes.authCallback, siteOrigin());
  redirectTo.searchParams.set("next", routes.updatePassword);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: redirectTo.toString(),
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  // Do not reveal whether the email is registered (Supabase enumeration protection).
  return { info: copy.auth.forgotPasswordSent };
}

export async function updatePasswordFromRecovery(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = updatePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.recoveryLink };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  revalidatePath("/", "layout");
  redirect(routes.home);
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
