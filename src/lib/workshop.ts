import "server-only";

import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  isManagerRole,
  parseWorkshopRole,
  type WorkshopRole,
} from "@/lib/workshop-roles";

export {
  isManagerRole,
  isOwnerRole,
  type WorkshopRole,
} from "@/lib/workshop-roles";

function asSingleRelation<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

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

type WorkshopEconomics = {
  name: string | null;
  parts_markup_bps: number;
  default_labor_rate_cents: number;
};

type MembershipBundle = {
  workshopId: string;
  role: WorkshopRole;
  displayName: string | null;
  workshopName: string | null;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
};

async function loadMembershipBundle(
  supabase: SupabaseClient,
  userId: string,
): Promise<MembershipBundle | null> {
  const { data: membership, error: memberError } = await supabase
    .from("workshop_members")
    .select(
      "workshop_id, role, workshops(name, parts_markup_bps, default_labor_rate_cents)",
    )
    .eq("user_id", userId)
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
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const workshop = asSingleRelation(
    membership.workshops as WorkshopEconomics | WorkshopEconomics[] | null,
  );

  return {
    workshopId: membership.workshop_id as string,
    role: parseWorkshopRole(membership.role),
    displayName: profile?.display_name ?? null,
    workshopName: workshop?.name ?? null,
    partsMarkupBps: workshop?.parts_markup_bps ?? 0,
    defaultLaborRateCents: workshop?.default_labor_rate_cents ?? 0,
  };
}

const getRequestWorkshopAuth = cache(async () => {
  if (!getSupabasePublicEnv()) {
    return { kind: "no-env" as const };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { kind: "no-user" as const, supabase };
  }

  const membership = await loadMembershipBundle(supabase, user.id);

  return {
    kind: "ok" as const,
    supabase,
    user,
    membership,
  };
});

export async function requireUser(): Promise<AuthOk | AuthErr> {
  const auth = await getRequestWorkshopAuth();
  if (auth.kind === "no-env") {
    return { error: copy.auth.errors.missingConfig };
  }
  if (auth.kind === "no-user") {
    return { error: copy.auth.errors.unauthenticated };
  }
  return { supabase: auth.supabase, user: auth.user };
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
  const auth = await getRequestWorkshopAuth();
  if (auth.kind === "no-env") {
    return { error: copy.auth.errors.missingConfig };
  }
  if (auth.kind === "no-user") {
    return { error: copy.auth.errors.unauthenticated };
  }
  if (!auth.membership) {
    return { error: copy.auth.errors.noWorkshop };
  }

  return {
    supabase: auth.supabase,
    user: auth.user,
    ...auth.membership,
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

/** Owner or administrator (ADR 0005): Finanzas and job labor money. */
export async function requireWorkshopManager(): Promise<WorkshopContext | AuthErr> {
  const ctx = await requireWorkshop();
  if ("error" in ctx) {
    return ctx;
  }
  if (!isManagerRole(ctx.role)) {
    return { error: copy.team.errors.managerOnly };
  }
  return ctx;
}

export async function getSessionUser() {
  const auth = await getRequestWorkshopAuth();
  if (auth.kind !== "ok") {
    return null;
  }
  return auth.user;
}

export type WorkshopLoaderSession = {
  workshopId: string;
};

export async function getWorkshopLoaderSession(): Promise<WorkshopLoaderSession | null> {
  const auth = await getRequestWorkshopAuth();
  if (auth.kind !== "ok" || !auth.membership) {
    return null;
  }
  return {
    workshopId: auth.membership.workshopId,
  };
}

export async function withWorkshopSession<T>(
  fn: (session: WorkshopLoaderSession) => Promise<T>,
): Promise<T | null> {
  const session = await getWorkshopLoaderSession();
  if (!session) {
    return null;
  }
  return fn(session);
}

export async function getWorkshopProfile(): Promise<WorkshopProfile | null> {
  const auth = await getRequestWorkshopAuth();
  if (auth.kind === "no-env") {
    return unconfiguredProfile;
  }
  if (auth.kind === "no-user" || !auth.membership) {
    return null;
  }

  return {
    id: auth.user.id,
    ...auth.membership,
    needsDisplayName: !auth.membership.displayName?.trim(),
  };
}

export function workshopDisplayName(profile: WorkshopProfile | null) {
  const name = profile?.workshopName?.trim();
  return name || copy.nav.untitledWorkshop;
}
