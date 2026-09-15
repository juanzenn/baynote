import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

function asSingleRelation<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export type WorkshopRole = "owner" | "member";

export type WorkshopContext = {
  supabase: SupabaseClient;
  user: User;
  workshopId: string;
  role: WorkshopRole;
  displayName: string | null;
  workshopName: string | null;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
};

export type WorkshopProfile = {
  id: string;
  workshopId: string;
  role: WorkshopRole;
  displayName: string | null;
  workshopName: string | null;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
  needsDisplayName: boolean;
};

const unconfiguredProfile: WorkshopProfile = {
  id: "unconfigured",
  workshopId: "unconfigured",
  role: "owner",
  displayName: null,
  workshopName: null,
  partsMarkupBps: 0,
  defaultLaborRateCents: 0,
  needsDisplayName: false,
};

type AuthOk = { supabase: SupabaseClient; user: User };
type AuthErr = { error: string };

export async function requireUser(): Promise<AuthOk | AuthErr> {
  if (!getSupabasePublicEnv()) {
    return { error: copy.auth.errors.missingConfig };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: copy.auth.errors.unauthenticated };
  }

  return { supabase, user };
}

export async function lookupWorkshopId(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("workshop_members")
    .select("workshop_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data?.workshop_id as string | undefined) ?? null;
}

export async function requireWorkshop(): Promise<WorkshopContext | AuthErr> {
  const auth = await requireUser();
  if ("error" in auth) {
    return auth;
  }

  const { supabase, user } = auth;

  const { data: membership, error: memberError } = await supabase
    .from("workshop_members")
    .select(
      "workshop_id, role, workshops(name, parts_markup_bps, default_labor_rate_cents)",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message);
  }

  if (!membership) {
    return { error: copy.auth.errors.noWorkshop };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const workshop = asSingleRelation(
    membership.workshops as
      | {
          name: string | null;
          parts_markup_bps: number;
          default_labor_rate_cents: number;
        }
      | {
          name: string | null;
          parts_markup_bps: number;
          default_labor_rate_cents: number;
        }[]
      | null,
  );

  return {
    supabase,
    user,
    workshopId: membership.workshop_id as string,
    role: membership.role as WorkshopRole,
    displayName: profile?.display_name ?? null,
    workshopName: workshop?.name ?? null,
    partsMarkupBps: workshop?.parts_markup_bps ?? 0,
    defaultLaborRateCents: workshop?.default_labor_rate_cents ?? 0,
  };
}

export async function requireWorkshopOwner(): Promise<WorkshopContext | AuthErr> {
  const ctx = await requireWorkshop();
  if ("error" in ctx) {
    return ctx;
  }
  if (ctx.role !== "owner") {
    return { error: copy.team.errors.ownerOnly };
  }
  return ctx;
}

export async function getSessionUser() {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getWorkshopProfile(): Promise<WorkshopProfile | null> {
  if (!getSupabasePublicEnv()) {
    return unconfiguredProfile;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: membership, error: memberError } = await supabase
    .from("workshop_members")
    .select(
      "workshop_id, role, workshops(name, parts_markup_bps, default_labor_rate_cents)",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError) {
    throw new Error(memberError.message);
  }

  if (!membership) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const workshop = asSingleRelation(
    membership.workshops as
      | {
          name: string | null;
          parts_markup_bps: number;
          default_labor_rate_cents: number;
        }
      | {
          name: string | null;
          parts_markup_bps: number;
          default_labor_rate_cents: number;
        }[]
      | null,
  );

  const displayName = profile?.display_name ?? null;

  return {
    id: user.id,
    workshopId: membership.workshop_id as string,
    role: membership.role as WorkshopRole,
    displayName,
    workshopName: workshop?.name ?? null,
    partsMarkupBps: workshop?.parts_markup_bps ?? 0,
    defaultLaborRateCents: workshop?.default_labor_rate_cents ?? 0,
    needsDisplayName: !displayName?.trim(),
  };
}

export function workshopDisplayName(profile: WorkshopProfile | null) {
  const name = profile?.workshopName?.trim();
  return name || copy.nav.untitledWorkshop;
}
