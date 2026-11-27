import "server-only";

import {
  getCajaLedgerTotals,
  type CajaMovementRow,
} from "@/lib/caja";
import { utilidadAvailableCents } from "@/lib/calculations/utilidad";
import { copy } from "@/lib/copy";
import type { PaymentDestinationRow } from "@/lib/economics-types";
import { getUnpaidPersonPayablesCents } from "@/lib/owe-lines";
import { listWorkshopPaymentMethods } from "@/lib/payment-methods";
import { requireWorkshopOwner } from "@/lib/workshop";

export type UtilidadView = {
  cajaBalanceCents: number;
  reservedCents: number;
  availableCents: number;
  destinations: PaymentDestinationRow[];
  recentWithdrawals: CajaMovementRow[];
};

export async function getUtilidadView(): Promise<UtilidadView> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const [totals, reservedCents, methods] = await Promise.all([
    getCajaLedgerTotals(auth.supabase, auth.workshopId),
    getUnpaidPersonPayablesCents(),
    listWorkshopPaymentMethods(),
  ]);

  const availableCents = utilidadAvailableCents({
    cajaBalanceCents: totals.balanceCents,
    unpaidPersonPayablesCents: reservedCents,
  });

  const { data, error } = await auth.supabase
    .from("caja_movements")
    .select(
      "id, direction, kind, amount_cents, liquidation_id, notes, created_at, liquidations(customers(name))",
    )
    .eq("workshop_id", auth.workshopId)
    .eq("kind", "utilidad_retiro")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(error.message || copy.utilidad.errors.load);
  }

  const recentWithdrawals = (data ?? []).map((row) => {
    const liquidationRaw = row.liquidations as
      | { customers: { name: string } | { name: string }[] | null }
      | { customers: { name: string } | { name: string }[] | null }[]
      | null;
    const liquidation = Array.isArray(liquidationRaw)
      ? (liquidationRaw[0] ?? null)
      : liquidationRaw;
    const customersRaw = liquidation?.customers ?? null;
    const customer = Array.isArray(customersRaw)
      ? (customersRaw[0] ?? null)
      : customersRaw;
    return {
      id: row.id as string,
      direction: row.direction as CajaMovementRow["direction"],
      kind: row.kind as CajaMovementRow["kind"],
      amountCents: row.amount_cents as number,
      liquidationId: (row.liquidation_id as string | null) ?? null,
      customerName: customer?.name ?? null,
      notes: (row.notes as string | null) ?? null,
      createdAt: row.created_at as string,
    };
  });

  return {
    cajaBalanceCents: totals.balanceCents,
    reservedCents,
    availableCents,
    destinations: methods.filter((m) => m.enabled && m.id),
    recentWithdrawals,
  };
}
