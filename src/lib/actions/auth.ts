"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  toInviteSignupUserMetadata,
  toSignupUserMetadata,
} from "../../../db/schema";
import { mapAuthError } from "@/lib/auth-errors";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { hashInviteToken } from "@/lib/invite-token";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  inviteSignInSchema,
  inviteSignUpSchema,
  signInSchema,
  signUpSchema,
  updateDisplayNameSchema,
} from "@/lib/validations/auth";
import { settingsToColumns } from "@/lib/validations/settings";
import { requireUser } from "@/lib/workshop";

function mapInviteRpcError(message: string) {
  if (message.includes("already_membered")) {
    return copy.invite.alreadyMember;
  }
  if (message.includes("invite_expired")) {
    return copy.invite.expired;
  }
  if (message.includes("invite_revoked")) {
    return copy.invite.revoked;
  }
  if (message.includes("invalid_invite")) {
    return copy.invite.invalid;
  }
  if (message.includes("not_authenticated")) {
    return copy.auth.errors.unauthenticated;
  }
  return copy.auth.errors.generic;
}

async function acceptInviteRpc(
  token: string,
  opts?: { allowAlreadyMember?: boolean },
) {
  const supabase = await createClient();
  const raw = token.trim();
  // Use the same Node SHA-256 hex stored at invite create — avoids pgcrypto mismatch.
  const tokenHash = hashInviteToken(raw);
  const { error: byHashError } = await supabase.rpc(
    "accept_workshop_invite_by_hash",
    { p_token_hash: tokenHash },
  );
  if (!byHashError) {
    return null;
  }

  // Fallback for DBs that only have the older RPC.
  const { error } = await supabase.rpc("accept_workshop_invite", {
    p_token: raw,
  });
  if (!error) {
    return null;
  }

  const message = byHashError.message || error.message;
  if (
    opts?.allowAlreadyMember &&
    message.includes("already_membered")
  ) {
    return null;
  }
  return mapInviteRpcError(message);
}

/** If signup stored invite_token in metadata but accept never ran, finish join. */
async function acceptPendingInviteFromMetadata() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pending = user?.user_metadata?.invite_token;
  if (typeof pending !== "string" || !pending.trim()) {
    return;
  }

  await acceptInviteRpc(pending, { allowAlreadyMember: true });
}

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

export async function signUpWithInvite(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = inviteSignUpSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? copy.auth.errors.generic };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: toInviteSignupUserMetadata({
        displayName: parsed.data.displayName,
        inviteToken: parsed.data.inviteToken,
      }),
    },
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  if (!data.session || !data.user) {
    // Trigger should have attached membership using invite_token metadata.
    return { info: copy.auth.checkEmail };
  }

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      display_name: parsed.data.displayName,
      email: data.user.email ?? parsed.data.email,
    },
    { onConflict: "id" },
  );

  if (profileError && profileError.code !== "23505") {
    return { error: copy.auth.errors.profileSave };
  }

  // Trigger may have already joined; allow already_membered.
  const inviteError = await acceptInviteRpc(parsed.data.inviteToken, {
    allowAlreadyMember: true,
  });
  if (inviteError) {
    return { error: inviteError };
  }

  const { data: membership } = await supabase
    .from("workshop_members")
    .select("workshop_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (!membership?.workshop_id) {
    return { error: copy.invite.joinFailed };
  }

  revalidatePath("/", "layout");
  redirect(routes.home);
}

export async function signInWithInvite(input: unknown) {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const parsed = inviteSignInSchema.safeParse(input);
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

  const inviteError = await acceptInviteRpc(parsed.data.inviteToken);
  if (inviteError) {
    return { error: inviteError };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: membership } = await supabase
      .from("workshop_members")
      .select("workshop_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!membership?.workshop_id) {
      return { error: copy.invite.joinFailed };
    }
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
