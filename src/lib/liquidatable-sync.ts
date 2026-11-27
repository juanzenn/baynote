import "server-only";

import { partSublineCents } from "@/lib/calculations/part-sublines";
import { laborLineCents } from "@/lib/calculations/labor";
import type { LiquidatableKind } from "@/lib/economics-types";
import { isDraftingAttachedUnit } from "@/lib/job-line-lock-status";
import { autoCancelEmptyDraftingLiquidations } from "@/lib/liquidation-cancel";
import type { SupabaseClient } from "@supabase/supabase-js";

type DesiredUnit = {
  partId: string | null;
  laborEntryId: string | null;
  kind: LiquidatableKind;
  label: string;
  amountCents: number;
  customerId: string;
};

type MutableUnit = {
  id: string;
  amount_cents: number;
  label: string;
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

async function mirrorUnit(
  supabase: SupabaseClient,
  workshopId: string,
  unit: MutableUnit,
  desired: DesiredUnit,
  status: "free" | "attached",
) {
  if (
    unit.amount_cents === desired.amountCents &&
    unit.label === desired.label
  ) {
    return;
  }
  const { error } = await supabase
    .from("liquidatable_units")
    .update({
      amount_cents: desired.amountCents,
      label: desired.label,
      customer_id: desired.customerId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", unit.id)
    .eq("workshop_id", workshopId)
    .eq("status", status);
  if (error) {
    throw new Error(error.message);
  }
}

async function findDraftingLiquidationId(
  supabase: SupabaseClient,
  workshopId: string,
  customerId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("liquidations")
    .select("id")
    .eq("workshop_id", workshopId)
    .eq("customer_id", customerId)
    .eq("status", "in_progress")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return (data?.id as string | undefined) ?? null;
}

export async function attachFreeUnitsToLiquidation(
  supabase: SupabaseClient,
  args: {
    workshopId: string;
    customerId: string;
    liquidationId: string;
  },
): Promise<void> {
  const { error } = await supabase
    .from("liquidatable_units")
    .update({
      status: "attached",
      liquidation_id: args.liquidationId,
      updated_at: new Date().toISOString(),
    })
    .eq("workshop_id", args.workshopId)
    .eq("customer_id", args.customerId)
    .eq("status", "free")
    .is("liquidation_id", null);

  if (error) {
    throw new Error(error.message);
  }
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
    const { data: attachedRows } = await supabase
      .from("liquidatable_units")
      .select("id, liquidation_id, liquidations(status)")
      .eq("workshop_id", workshopId)
      .eq("maintenance_record_id", recordId)
      .eq("status", "attached");

    const draftingRows = (attachedRows ?? []).filter((row) =>
      isDraftingAttachedUnit({
        status: "attached",
        liquidations: row.liquidations as
          | { status: string }
          | { status: string }[]
          | null,
      }),
    );
    const dropAttachedIds = draftingRows.map((row) => row.id as string);
    const droppedLiquidationIds = draftingRows.map(
      (row) => row.liquidation_id as string | null,
    );

    const { error: deleteFreeError } = await supabase
      .from("liquidatable_units")
      .delete()
      .eq("workshop_id", workshopId)
      .eq("maintenance_record_id", recordId)
      .eq("status", "free");
    if (deleteFreeError) {
      throw new Error(deleteFreeError.message);
    }

    if (dropAttachedIds.length > 0) {
      const { error: deleteAttachedError } = await supabase
        .from("liquidatable_units")
        .delete()
        .eq("workshop_id", workshopId)
        .in("id", dropAttachedIds);
      if (deleteAttachedError) {
        throw new Error(deleteAttachedError.message);
      }
    }

    await autoCancelEmptyDraftingLiquidations(supabase, {
      workshopId,
      liquidationIds: droppedLiquidationIds,
    });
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
    .select(
      "id, part_id, labor_entry_id, kind, status, amount_cents, label, liquidation_id, liquidations(status)",
    )
    .eq("workshop_id", workshopId)
    .eq("maintenance_record_id", recordId);

  if (existingError) {
    throw new Error(existingError.message);
  }

  type DraftingUnit = MutableUnit & { liquidation_id: string | null };

  const freeByKey = new Map<string, MutableUnit>();
  const draftingAttachedByKey = new Map<string, DraftingUnit>();
  const heldKeys = new Set<string>();

  for (const row of existing ?? []) {
    const key = unitKey({
      partId: row.part_id as string | null,
      laborEntryId: row.labor_entry_id as string | null,
      kind: row.kind as string,
    });
    const mutable: MutableUnit = {
      id: row.id as string,
      amount_cents: row.amount_cents as number,
      label: row.label as string,
    };

    if (row.status === "free") {
      freeByKey.set(key, mutable);
      continue;
    }

    if (
      row.status === "attached" &&
      isDraftingAttachedUnit({
        status: row.status as string,
        liquidations: row.liquidations as
          | { status: string }
          | { status: string }[]
          | null,
      })
    ) {
      draftingAttachedByKey.set(key, {
        ...mutable,
        liquidation_id: row.liquidation_id as string | null,
      });
      continue;
    }

    heldKeys.add(key);
  }

  const draftingLiquidationId = await findDraftingLiquidationId(
    supabase,
    workshopId,
    customerId,
  );

  const seen = new Set<string>();

  for (const unit of desired) {
    const key = unitKey(unit);
    seen.add(key);

    if (heldKeys.has(key)) {
      continue;
    }

    const draftingAttached = draftingAttachedByKey.get(key);
    if (draftingAttached) {
      await mirrorUnit(
        supabase,
        workshopId,
        draftingAttached,
        unit,
        "attached",
      );
      continue;
    }

    const current = freeByKey.get(key);
    if (current) {
      await mirrorUnit(supabase, workshopId, current, unit, "free");

      if (draftingLiquidationId) {
        const { error } = await supabase
          .from("liquidatable_units")
          .update({
            status: "attached",
            liquidation_id: draftingLiquidationId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", current.id)
          .eq("workshop_id", workshopId)
          .eq("status", "free");
        if (error) {
          throw new Error(error.message);
        }
      }
    } else {
      const insertStatus = draftingLiquidationId ? "attached" : "free";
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
        status: insertStatus,
        liquidation_id: draftingLiquidationId,
      });
      if (error) {
        throw new Error(error.message);
      }
    }
  }

  const staleFreeIds = [...freeByKey.entries()]
    .filter(([key]) => !seen.has(key))
    .map(([, row]) => row.id);
  const staleDrafting = [...draftingAttachedByKey.entries()]
    .filter(([key]) => !seen.has(key))
    .map(([, row]) => row);
  const staleDraftingIds = staleDrafting.map((row) => row.id);
  const staleIds = [...staleFreeIds, ...staleDraftingIds];

  if (staleIds.length > 0) {
    const { error } = await supabase
      .from("liquidatable_units")
      .delete()
      .eq("workshop_id", workshopId)
      .in("id", staleIds);
    if (error) {
      throw new Error(error.message);
    }
  }

  await autoCancelEmptyDraftingLiquidations(supabase, {
    workshopId,
    liquidationIds: staleDrafting.map((row) => row.liquidation_id),
  });
}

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
