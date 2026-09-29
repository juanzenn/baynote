import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { copy } from "@/lib/copy";
import { cajaBalanceCents } from "@/lib/calculations/caja";
import type {
  CajaMovementDirection,
  CajaMovementKind,
} from "@/lib/economics-types";
import { requireWorkshopOwner } from "@/lib/workshop";

export type CajaMovementRow = {
  id: string;
  direction: CajaMovementDirection;
  kind: CajaMovementKind;
  amountCents: number;
  liquidationId: string | null;
  customerName: string | null;
  notes: string | null;
  createdAt: string;
};

export type CajaLedger = {
  balanceCents: number;
  movements: CajaMovementRow[];
};

type MovementDbRow = {
  id: string;
  direction: CajaMovementDirection;
  kind: CajaMovementKind;
  amount_cents: number;
  liquidation_id: string | null;
  notes: string | null;
  created_at: string;
  liquidations:
    | { customers: { name: string } | { name: string }[] | null }
    | { customers: { name: string } | { name: string }[] | null }[]
    | null;
};

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * Idempotent credit when a liquidación completes.
 * Unique (workshop_id, liquidation_id) makes re-runs safe.
 */
export async function creditCajaForLiquidation(
  supabase: SupabaseClient,
  params: {
    workshopId: string;
    createdBy: string;
    liquidationId: string;
    amountCents: number;
  },
): Promise<{ error?: string }> {
  if (params.amountCents <= 0) {
    return { error: copy.caja.errors.credit };
  }

  const { error } = await supabase.from("caja_movements").insert({
    workshop_id: params.workshopId,
    created_by: params.createdBy,
    direction: "credit",
    kind: "liquidation_credit",
    amount_cents: params.amountCents,
    liquidation_id: params.liquidationId,
  });

  if (!error) {
    return {};
  }

  // Unique violation — already credited for this liquidación.
  if (error.code === "23505") {
    return {};
  }

  return { error: copy.caja.errors.credit };
}

export async function getCajaLedger(): Promise<CajaLedger> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("caja_movements")
    .select(
      "id, direction, kind, amount_cents, liquidation_id, notes, created_at, liquidations(customers(name))",
    )
    .eq("workshop_id", auth.workshopId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.caja.errors.load);
  }

  const movements: CajaMovementRow[] = (data as MovementDbRow[] | null)?.map(
    (row) => {
      const liquidation = asSingle(row.liquidations);
      const customer = asSingle(liquidation?.customers);
      return {
        id: row.id,
        direction: row.direction,
        kind: row.kind,
        amountCents: row.amount_cents,
        liquidationId: row.liquidation_id,
        customerName: customer?.name ?? null,
        notes: row.notes,
        createdAt: row.created_at,
      };
    },
  ) ?? [];

  return {
    balanceCents: cajaBalanceCents(movements),
    movements,
  };
}
