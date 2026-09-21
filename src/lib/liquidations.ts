import "server-only";

import type { LiquidatableUnitRow } from "@/lib/economics-types";
import { copy } from "@/lib/copy";
import { requireWorkshopOwner } from "@/lib/workshop";

type UnitDbRow = {
  id: string;
  customer_id: string;
  maintenance_record_id: string;
  part_id: string | null;
  labor_entry_id: string | null;
  kind: LiquidatableUnitRow["kind"];
  label: string;
  amount_cents: number;
  status: "open" | "liquidated";
  liquidation_batch_id: string | null;
  customers: { name: string } | { name: string }[] | null;
  maintenance_records: { title: string } | { title: string }[] | null;
};

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapUnit(row: UnitDbRow): LiquidatableUnitRow {
  const customer = asSingle(row.customers);
  const record = asSingle(row.maintenance_records);
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: customer?.name ?? "—",
    maintenanceRecordId: row.maintenance_record_id,
    jobTitle: record?.title ?? "—",
    partId: row.part_id,
    laborEntryId: row.labor_entry_id,
    kind: row.kind,
    label: row.label,
    amountCents: row.amount_cents,
    status: row.status,
    liquidationBatchId: row.liquidation_batch_id,
  };
}

const UNIT_SELECT =
  "id, customer_id, maintenance_record_id, part_id, labor_entry_id, kind, label, amount_cents, status, liquidation_batch_id, customers(name), maintenance_records(title)";

export async function listOpenLiquidatableUnits(opts?: {
  customerId?: string;
}): Promise<LiquidatableUnitRow[]> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  let query = auth.supabase
    .from("liquidatable_units")
    .select(UNIT_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("status", "open")
    .order("created_at", { ascending: true });

  if (opts?.customerId) {
    query = query.eq("customer_id", opts.customerId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  return ((data ?? []) as unknown as UnitDbRow[]).map(mapUnit);
}

export type LiquidationBatchSummary = {
  id: string;
  customerId: string;
  customerName: string;
  paymentMethodKind: string;
  paymentReference: string | null;
  paidAt: string;
  totalCents: number;
  createdAt: string;
};

export async function listRecentLiquidationBatches(
  limit = 20,
): Promise<LiquidationBatchSummary[]> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("liquidation_batches")
    .select(
      "id, customer_id, payment_method_kind, payment_reference, paid_at, total_cents, created_at, customers(name)",
    )
    .eq("workshop_id", auth.workshopId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  return (data ?? []).map((row) => {
    const customer = asSingle(
      row.customers as { name: string } | { name: string }[] | null,
    );
    return {
      id: row.id as string,
      customerId: row.customer_id as string,
      customerName: customer?.name ?? "—",
      paymentMethodKind: row.payment_method_kind as string,
      paymentReference: (row.payment_reference as string | null) ?? null,
      paidAt: row.paid_at as string,
      totalCents: row.total_cents as number,
      createdAt: row.created_at as string,
    };
  });
}
