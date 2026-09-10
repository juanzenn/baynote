import "server-only";

import { cache } from "react";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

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

export const getSessionUser = cache(async function getSessionUser() {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getWorkshopProfile = cache(async function getWorkshopProfile(): Promise<WorkshopProfile | null> {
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

  const { data, error } = await supabase
    .from("profiles")
    .select("id, workshop_name, parts_markup_bps, default_labor_rate_cents")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    const { error: insertError } = await supabase
      .from("profiles")
      .insert({ id: user.id });

    if (insertError && insertError.code !== "23505") {
      throw new Error(insertError.message);
    }

    return {
      id: user.id,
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
});

export function workshopDisplayName(profile: WorkshopProfile | null) {
  const name = profile?.workshopName?.trim();
  return name || copy.nav.untitledWorkshop;
}
