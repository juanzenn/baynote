import "server-only";

import { createClient } from "@supabase/supabase-js";

import {
  buildClientQuote,
  type ClientQuote,
} from "@/lib/calculations/client-quote";
import { getSupabasePublicEnv } from "@/lib/env";
import type { recordStatusValues } from "@/lib/validations/maintenance";

export type PublicSharedJob = {
  id: string;
  shareToken: string;
  title: string;
  description: string;
  date: string;
  km: number;
  status: (typeof recordStatusValues)[number];
  ownerNotes: string | null;
  workshopName: string | null;
  vehicleLabel: string | null;
  customerName: string | null;
  quote: ClientQuote;
};

type RpcPart = {
  name: string;
  brand: string | null;
  part_number: string | null;
  quantity: string | number;
  unit_cost_cents: number;
  markup_bps: number;
  delivery_cost_cents: number;
  notes: string | null;
};

type RpcLabor = {
  description: string;
  duration_minutes: number;
  hourly_rate_cents: number;
};

type RpcPayload = {
  id: string;
  share_token: string;
  title: string;
  description: string;
  date: string;
  km: number;
  status: PublicSharedJob["status"];
  owner_notes: string | null;
  workshop_name: string | null;
  vehicle_label: string | null;
  customer_name: string | null;
  parts: RpcPart[] | null;
  labor: RpcLabor[] | null;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createAnonClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    return null;
  }
  return createClient(env.url, env.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function normalizeQuantity(value: string | number): string {
  if (typeof value === "number") {
    return String(value);
  }
  return value;
}

/**
 * Load one shared job by opaque token for the public client view.
 * Uses the security-definer RPC so anon cannot list other workshops’ jobs.
 */
export async function getPublicSharedJob(
  shareToken: string,
): Promise<PublicSharedJob | null> {
  if (!UUID_RE.test(shareToken)) {
    return null;
  }

  const supabase = createAnonClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.rpc("get_shared_job", {
    p_share_token: shareToken,
  });

  if (error || data == null) {
    return null;
  }

  const payload = data as RpcPayload;
  const quote = buildClientQuote(
    (payload.parts ?? []).map((part) => ({
      name: part.name,
      brand: part.brand,
      partNumber: part.part_number,
      notes: part.notes,
      quantity: normalizeQuantity(part.quantity),
      unitCostCents: part.unit_cost_cents,
      markupBps: part.markup_bps,
      deliveryCostCents: part.delivery_cost_cents,
    })),
    (payload.labor ?? []).map((entry) => ({
      description: entry.description,
      durationMinutes: entry.duration_minutes,
      hourlyRateCents: entry.hourly_rate_cents,
    })),
  );

  return {
    id: payload.id,
    shareToken: payload.share_token,
    title: payload.title,
    description: payload.description,
    date: payload.date,
    km: payload.km,
    status: payload.status,
    ownerNotes: payload.owner_notes,
    workshopName: payload.workshop_name,
    vehicleLabel: payload.vehicle_label,
    customerName: payload.customer_name,
    quote,
  };
}
