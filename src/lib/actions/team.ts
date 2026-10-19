"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { copy } from "@/lib/copy";
import {
  generateInviteToken,
  hashInviteToken,
  INVITE_TTL_DAYS,
} from "@/lib/invite-token";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";
import {
  assignableWorkshopRoles,
  parseWorkshopRole,
  type WorkshopRole,
} from "@/lib/workshop-roles";

export type TeamMember = {
  userId: string;
  displayName: string | null;
  email: string | null;
  role: WorkshopRole;
};

export type ActiveInvite = {
  id: string;
  expiresAt: string;
  url: string;
  rawToken: string;
};

export async function listTeamMembers(): Promise<
  { members: TeamMember[] } | { error: string }
> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("workshop_members")
    .select("user_id, role, profiles(display_name, email)")
    .eq("workshop_id", auth.workshopId)
    .order("created_at", { ascending: true });

  if (error) {
    return { error: copy.team.errors.load };
  }

  const members: TeamMember[] = (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const typed = profile as
      | { display_name: string | null; email: string | null }
      | null
      | undefined;
    return {
      userId: row.user_id as string,
      displayName: typed?.display_name ?? null,
      email: typed?.email ?? null,
      role: parseWorkshopRole(row.role),
    };
  });

  return { members };
}

export async function getActiveInvite(): Promise<
  | { invite: { id: string; expiresAt: string } | null }
  | { error: string }
> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("workshop_invites")
    .select("id, expires_at, revoked_at")
    .eq("workshop_id", auth.workshopId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { error: copy.team.errors.load };
  }

  if (!data) {
    return { invite: null };
  }

  return {
    invite: {
      id: data.id as string,
      expiresAt: data.expires_at as string,
    },
  };
}

export async function createWorkshopInvite(): Promise<
  { invite: ActiveInvite } | { error: string }
> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  // Revoke any active invites for this workshop first (single active link).
  const { error: revokeError } = await auth.supabase
    .from("workshop_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("workshop_id", auth.workshopId)
    .is("revoked_at", null);

  if (revokeError) {
    return { error: copy.team.errors.create };
  }

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITE_TTL_DAYS);

  const { data, error } = await auth.supabase
    .from("workshop_invites")
    .insert({
      workshop_id: auth.workshopId,
      token_hash: tokenHash,
      created_by: auth.user.id,
      expires_at: expiresAt.toISOString(),
    })
    .select("id, expires_at")
    .single();

  if (error || !data) {
    return { error: copy.team.errors.create };
  }

  revalidatePath(routes.settings);

  return {
    invite: {
      id: data.id as string,
      expiresAt: data.expires_at as string,
      rawToken,
      url: absoluteInviteUrl(rawToken),
    },
  };
}

export async function revokeWorkshopInvite(): Promise<
  { success: string } | { error: string }
> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("workshop_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("workshop_id", auth.workshopId)
    .is("revoked_at", null);

  if (error) {
    return { error: copy.team.errors.revoke };
  }

  revalidatePath(routes.settings);
  return { success: copy.team.revoked };
}

const updateMemberRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(assignableWorkshopRoles),
});

/** Owner-only: switch a teammate between member and administrator (ADR 0005). */
export async function updateMemberRole(
  input: unknown,
): Promise<{ success: string } | { error: string }> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = updateMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: copy.team.errors.role };
  }

  const { error } = await auth.supabase.rpc("set_workshop_member_role", {
    p_user_id: parsed.data.userId,
    p_role: parsed.data.role,
  });

  if (error) {
    if (error.message.includes("cannot_change_owner")) {
      return { error: copy.team.errors.cannotChangeOwner };
    }
    if (error.message.includes("forbidden")) {
      return { error: copy.team.errors.ownerOnly };
    }
    return { error: copy.team.errors.role };
  }

  revalidatePath(routes.settingsSection("equipo"));
  revalidatePath(routes.cuentas);
  return { success: copy.team.roleUpdated };
}

function absoluteInviteUrl(token: string) {
  const path = routes.invite(token);
  const site =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    process.env.VERCEL_URL?.replace(/\/$/, "");
  if (site) {
    const base = site.startsWith("http") ? site : `https://${site}`;
    return `${base}${path}`;
  }
  return path;
}
