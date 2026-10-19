import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { copy } from "@/lib/copy";
import {
  cajaBalanceCents,
  clampCajaPage,
  parseCajaPage,
} from "@/lib/calculations/caja";
import type {
  CajaMovementDirection,
  CajaMovementKind,
} from "@/lib/economics-types";
import { requireWorkshopManager } from "@/lib/workshop";

export { parseCajaPage };

/** Movements per page on Finanzas → Caja. */
export const CAJA_PAGE_SIZE = 20;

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
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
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
 * Amount must exclude part_base (shop recovery — ADR 0009).
 * Zero/negative amounts are a no-op (e.g. base-only liquidación).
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
    return {};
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

/**
 * Debit Caja for a nómina (or later proveedor/utilidad) payout.
 * Returns the new movement id so owe lines can link to it.
 */
export async function debitCajaPayout(
  supabase: SupabaseClient,
  params: {
    workshopId: string;
    createdBy: string;
    kind: Extract<
      CajaMovementKind,
      "nomina_payout" | "proveedor_payout" | "utilidad_retiro"
    >;
    amountCents: number;
    notes?: string | null;
  },
): Promise<{ movementId?: string; error?: string }> {
  if (params.amountCents <= 0) {
    return { error: copy.caja.errors.debit };
  }

  const { data, error } = await supabase
    .from("caja_movements")
    .insert({
      workshop_id: params.workshopId,
      created_by: params.createdBy,
      direction: "debit",
      kind: params.kind,
      amount_cents: params.amountCents,
      liquidation_id: null,
      notes: params.notes?.trim() || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: copy.caja.errors.debit };
  }

  return { movementId: data.id as string };
}

function mapMovement(row: MovementDbRow): CajaMovementRow {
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
}

export async function getCajaLedger(pageInput = 1): Promise<CajaLedger> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const pageSize = CAJA_PAGE_SIZE;

  const { data: amountRows, error: amountError } = await auth.supabase
    .from("caja_movements")
    .select("direction, amount_cents")
    .eq("workshop_id", auth.workshopId);

  if (amountError) {
    throw new Error(amountError.message || copy.caja.errors.load);
  }

  const balanceCents = cajaBalanceCents(
    (amountRows ?? []).map((row) => ({
      direction: row.direction as CajaMovementDirection,
      amountCents: row.amount_cents as number,
    })),
  );

  const totalCount = amountRows?.length ?? 0;
  const { page, totalPages } = clampCajaPage(pageInput, totalCount, pageSize);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (totalCount === 0) {
    return {
      balanceCents,
      movements: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
    };
  }

  const { data, error } = await auth.supabase
    .from("caja_movements")
    .select(
      "id, direction, kind, amount_cents, liquidation_id, notes, created_at, liquidations(customers(name))",
    )
    .eq("workshop_id", auth.workshopId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    throw new Error(error.message || copy.caja.errors.load);
  }

  const movements = ((data as MovementDbRow[] | null) ?? []).map(mapMovement);

  return {
    balanceCents,
    movements,
    page,
    pageSize,
    totalCount,
    totalPages,
  };
}
