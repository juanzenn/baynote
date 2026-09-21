import "server-only";

import { partSublineCents } from "@/lib/calculations/part-sublines";
import { laborLineCents } from "@/lib/calculations/labor";
import type { LiquidatableKind } from "@/lib/economics-types";
import type { SupabaseClient } from "@supabase/supabase-js";

type DesiredUnit = {
  partId: string | null;
  laborEntryId: string | null;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  customerId: string;
};

function unitKey(unit: {
  partId: string | null;
  laborEntryId: string | null;
  kind: string;
}) {
  if (unit.partId) {
    return `part:${unit.partId}:${unit.kind}`;
  }
  return `labor:${unit.laborEntryId}`;
}

async function syncRecordLiquidatableUnitsUnsafe(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    userId: string;
    recordId: string;
  },
): Promise<void> {
  const { workshopId, userId, recordId } = args;

  const { data: record, error: recordError } = await supabase
    .from("maintenance_records")
    .select("id, status, vehicles(customer_id)")
    .eq("id", recordId)
    .eq("workshop_id", workshopId)
    .maybeSingle();

  if (recordError) {
    throw new Error(recordError.message);
  }
  if (!record) {
    return;
  }

  const vehicleJoin = record.vehicles as
    | { customer_id: string }
    | { customer_id: string }[]
    | null;
  const customerId = Array.isArray(vehicleJoin)
    ? vehicleJoin[0]?.customer_id
    : vehicleJoin?.customer_id;

  const status = record.status as string;
  const syncable = status === "in_progress" || status === "completed";

  if (!syncable || !customerId) {
    const { error: deleteError } = await supabase
      .from("liquidatable_units")
      .delete()
      .eq("workshop_id", workshopId)
      .eq("maintenance_record_id", recordId)
      .eq("status", "open");
    if (deleteError) {
      throw new Error(deleteError.message);
    }
    return;
  }

  const [{ data: parts, error: partsError }, { data: labor, error: laborError }] =
    await Promise.all([
      supabase
        .from("parts")
        .select(
          "id, name, quantity, unit_cost_cents, markup_bps, delivery_cost_cents",
        )
        .eq("workshop_id", workshopId)
        .eq("maintenance_record_id", recordId),
      supabase
        .from("labor_entries")
        .select("id, description, duration_minutes, hourly_rate_cents")
        .eq("workshop_id", workshopId)
        .eq("maintenance_record_id", recordId),
    ]);

  if (partsError) {
    throw new Error(partsError.message);
  }
  if (laborError) {
    throw new Error(laborError.message);
  }

  const desired: DesiredUnit[] = [];

  for (const part of parts ?? []) {
    const split = partSublineCents(
      String(part.quantity),
      part.unit_cost_cents as number,
      part.markup_bps as number,
      part.delivery_cost_cents as number,
    );
    const label = String(part.name);
    const partId = part.id as string;
    const push = (kind: LiquidatableKind, amountCents: number) => {
      if (amountCents > 0) {
        desired.push({
          partId,
          laborEntryId: null,
          kind,
          label,
          amountCents,
          customerId,
        });
      }
    };
    push("part_base", split.baseCents);
    push("part_markup", split.markupCents);
    push("part_delivery", split.deliveryCents);
  }

  for (const entry of labor ?? []) {
    const amountCents = laborLineCents(
      entry.duration_minutes as number,
      entry.hourly_rate_cents as number,
    );
    if (amountCents > 0) {
      desired.push({
        partId: null,
        laborEntryId: entry.id as string,
        kind: "labor",
        label: String(entry.description),
        amountCents,
        customerId,
      });
    }
  }

  const { data: existing, error: existingError } = await supabase
    .from("liquidatable_units")
    .select("id, part_id, labor_entry_id, kind, status, amount_cents, label")
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId);

  if (existingError) {
    throw new Error(existingError.message);
  }

  const openByKey = new Map<
    string,
    {
      id: string;
      amount_cents: number;
      label: string;
    }
  >();
  for (const row of existing ?? []) {
    if (row.status !== "open") {
      continue;
    }
    openByKey.set(
      unitKey({
        partId: row.part_id as string | null,
        laborEntryId: row.labor_entry_id as string | null,
        kind: row.kind as string,
      }),
      {
        id: row.id as string,
        amount_cents: row.amount_cents as number,
        label: row.label as string,
      },
    );
  }

  const seen = new Set<string>();

  for (const unit of desired) {
    const key = unitKey(unit);
    seen.add(key);
    const current = openByKey.get(key);
    if (current) {
      if (
        current.amount_cents !== unit.amountCents ||
        current.label !== unit.label
      ) {
        const { error } = await supabase
          .from("liquidatable_units")
          .update({
            amount_cents: unit.amountCents,
            label: unit.label,
            customer_id: unit.customerId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", current.id)
          .eq("workshop_id", workshopId)
          .eq("status", "open");
        if (error) {
          throw new Error(error.message);
        }
      }
    } else {
      const { error } = await supabase.from("liquidatable_units").insert({
        workshop_id: workshopId,
        created_by: userId,
        customer_id: unit.customerId,
        maintenance_record_id: recordId,
        part_id: unit.partId,
        labor_entry_id: unit.laborEntryId,
        kind: unit.kind,
        label: unit.label,
        amount_cents: unit.amountCents,
        status: "open",
      });
      if (error) {
        throw new Error(error.message);
      }
    }
  }

  const staleIds = [...openByKey.entries()]
    .filter(([key]) => !seen.has(key))
    .map(([, row]) => row.id);

  if (staleIds.length > 0) {
    const { error } = await supabase
      .from("liquidatable_units")
      .delete()
      .eq("workshop_id", workshopId)
      .eq("status", "open")
      .in("id", staleIds);
    if (error) {
      throw new Error(error.message);
    }
  }
}

/**
 * Sync open liquidatable units for a maintenance record.
 * Never throws — part/labor/status saves must not fail if economics RLS is broken.
 */
export async function syncRecordLiquidatableUnits(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    userId: string;
    recordId: string;
  },
): Promise<void> {
  try {
    await syncRecordLiquidatableUnitsUnsafe(supabase, args);
  } catch (error) {
    console.error(
      "[liquidatable-sync] skipped after part/labor change:",
      error instanceof Error ? error.message : error,
      { recordId: args.recordId },
    );
  }
}
