import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

export type WorkshopProfile = {
  id: string;
  workshopName: string | null;
  partsMarkupBps: number;
  defaultLaborRateCents: number;
};

const unconfiguredProfile: WorkshopProfile = {
  id: "unconfigured",
  workshopName: null,
  partsMarkupBps: 0,
  defaultLaborRateCents: 0,
};

async function loadWorkshopProfile(
  userId: string,
  accessToken: string,
): Promise<WorkshopProfile> {
  const supabase = createAuthedClient(accessToken);

  const { data, error } = await supabase
    .from("profiles")
    .select("id, workshop_name, parts_markup_bps, default_labor_rate_cents")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    const { error: insertError } = await supabase
      .from("profiles")
      .insert({ id: userId });

    if (insertError && insertError.code !== "23505") {
      throw new Error(insertError.message);
    }

    return {
      id: userId,
      workshopName: null,
      partsMarkupBps: 0,
      defaultLaborRateCents: 0,
    };
  }

  return {
    id: data.id,
    workshopName: data.workshop_name,
    partsMarkupBps: data.parts_markup_bps,
    defaultLaborRateCents: data.default_labor_rate_cents,
  };
}

export async function getSessionUser() {
  const ctx = await getAuthContext();
  return ctx?.user ?? null;
}

export async function getWorkshopProfile(): Promise<WorkshopProfile | null> {
  if (!getSupabasePublicEnv()) {
    return unconfiguredProfile;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return null;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["workshop-profile", user.id],
    [cacheTags.profile(user.id)],
    () => loadWorkshopProfile(user.id, accessToken),
  );
}

export function workshopDisplayName(profile: WorkshopProfile | null) {
  const name = profile?.workshopName?.trim();
  return name || copy.nav.untitledWorkshop;
}
