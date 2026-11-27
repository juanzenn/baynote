import "server-only";

import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { shouldAutoCancelEmptyDrafting } from "@/lib/liquidation-discard";

/**
 * Terminal cancel shape: rotate share token so old public links 404.
 * Caller is responsible for releasing units / settling plans when needed.
 */
export async function markLiquidationCancelled(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    liquidationId: string;
    extra?: Record<string, unknown>;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("liquidations")
    .update({
      status: "cancelled",
      share_token: randomUUID(),
      total_cents: null,
      updated_at: new Date().toISOString(),
      ...args.extra,
    })
    .eq("id", args.liquidationId)
    .eq("workshop_id", args.workshopId);

  return { error: error?.message ?? null };
}

/**
 * After drafting-attached units were dropped, cancel empty in_progress orders.
 */
export async function autoCancelEmptyDraftingLiquidations(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    liquidationIds: Array<string | null | undefined>;
  },
): Promise<void> {
  const ids = [
    ...new Set(
      args.liquidationIds.filter(
        (id): id is string => typeof id === "string" && id.length > 0,
      ),
    ),
  ];
  if (ids.length === 0) {
    return;
  }

  for (const liquidationId of ids) {
    const { data: existing, error: existingError } = await supabase
      .from("liquidations")
      .select("id, status")
      .eq("id", liquidationId)
      .eq("workshop_id", args.workshopId)
      .maybeSingle();

    if (existingError || !existing) {
      continue;
    }

    const { count, error: countError } = await supabase
      .from("liquidatable_units")
      .select("id", { count: "exact", head: true })
      .eq("workshop_id", args.workshopId)
      .eq("liquidation_id", liquidationId)
      .eq("status", "attached");

    if (countError) {
      continue;
    }

    if (
      !shouldAutoCancelEmptyDrafting(
        existing.status as string,
        count ?? 0,
      )
    ) {
      continue;
    }

    await markLiquidationCancelled(supabase, {
      workshopId: args.workshopId,
      liquidationId,
    });
  }
}

/** After a job hard-delete, cancel the customer's empty drafting liquidación. */
export async function autoCancelEmptyDraftingForCustomer(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    customerId: string;
  },
): Promise<void> {
  const { data, error } = await supabase
    .from("liquidations")
    .select("id")
    .eq("workshop_id", args.workshopId)
    .eq("customer_id", args.customerId)
    .eq("status", "in_progress")
    .maybeSingle();

  if (error || !data?.id) {
    return;
  }

  await autoCancelEmptyDraftingLiquidations(supabase, {
    workshopId: args.workshopId,
    liquidationIds: [data.id as string],
  });
}
