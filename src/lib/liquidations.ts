import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { copy } from "@/lib/copy";
import type {
  LiquidatableKind,
  LiquidatableUnitRow,
  LiquidatableUnitStatus,
  LiquidationStatus,
  PaymentMethodKind,
} from "@/lib/economics-types";
import { getSignedMediaUrl } from "@/lib/media";
import { requireWorkshopManager } from "@/lib/workshop";

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

type UnitDbRow = {
  id: string;
  customer_id: string;
  maintenance_record_id: string;
  part_id: string | null;
  labor_entry_id: string | null;
  kind: LiquidatableKind;
  label: string;
  amount_cents: number;
  status: LiquidatableUnitStatus;
  liquidation_id: string | null;
  customers: { name: string } | { name: string }[] | null;
  maintenance_records: { title: string } | { title: string }[] | null;
};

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
    liquidationId: row.liquidation_id,
  };
}

const UNIT_SELECT =
  "id, customer_id, maintenance_record_id, part_id, labor_entry_id, kind, label, amount_cents, status, liquidation_id, customers(name), maintenance_records(title)";

export type LiquidationSummary = {
  id: string;
  customerId: string;
  customerName: string;
  status: LiquidationStatus;
  shareToken: string;
  totalCents: number | null;
  attachedTotalCents: number;
  unitCount: number;
  clientPaymentMethodKind: PaymentMethodKind | null;
  clientPaymentReference: string | null;
  clientPaymentProofPath: string | null;
  clientSubmittedAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LiquidationDetail = LiquidationSummary & {
  notes: string | null;
  clientPaymentProofUrl: string | null;
  units: LiquidatableUnitRow[];
};

type LiquidationDbRow = {
  id: string;
  customer_id: string;
  status: LiquidationStatus;
  share_token: string;
  total_cents: number | null;
  client_payment_method_kind: PaymentMethodKind | null;
  client_payment_reference: string | null;
  client_payment_proof_path: string | null;
  client_submitted_at: string | null;
  confirmed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customers: { name: string } | { name: string }[] | null;
};

function mapSummary(
  row: LiquidationDbRow,
  totals: { attachedTotalCents: number; unitCount: number },
): LiquidationSummary {
  const customer = asSingle(row.customers);
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: customer?.name ?? "—",
    status: row.status,
    shareToken: row.share_token,
    totalCents: row.total_cents,
    attachedTotalCents: totals.attachedTotalCents,
    unitCount: totals.unitCount,
    clientPaymentMethodKind: row.client_payment_method_kind,
    clientPaymentReference: row.client_payment_reference,
    clientPaymentProofPath: row.client_payment_proof_path,
    clientSubmittedAt: row.client_submitted_at,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function unitTotalsForLiquidations(
  supabase: SupabaseClient,
  workshopId: string,
  liquidationIds: string[],
): Promise<Map<string, { attachedTotalCents: number; unitCount: number }>> {
  const map = new Map<
    string,
    { attachedTotalCents: number; unitCount: number }
  >();
  if (liquidationIds.length === 0) {
    return map;
  }

  const { data, error } = await supabase
    .from("liquidatable_units")
    .select("liquidation_id, amount_cents, status")
    .eq("workshop_id", workshopId)
    .in("liquidation_id", liquidationIds)
    .in("status", ["attached", "liquidated"]);

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  for (const row of data ?? []) {
    const id = row.liquidation_id as string;
    const current = map.get(id) ?? { attachedTotalCents: 0, unitCount: 0 };
    current.attachedTotalCents += row.amount_cents as number;
    current.unitCount += 1;
    map.set(id, current);
  }
  return map;
}

export async function listLiquidations(): Promise<LiquidationSummary[]> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("liquidations")
    .select(
      "id, customer_id, status, share_token, total_cents, client_payment_method_kind, client_payment_reference, client_payment_proof_path, client_submitted_at, confirmed_at, notes, created_at, updated_at, customers(name)",
    )
    .eq("workshop_id", auth.workshopId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  const rows = (data ?? []) as unknown as LiquidationDbRow[];
  const totals = await unitTotalsForLiquidations(
    auth.supabase,
    auth.workshopId,
    rows.map((row) => row.id),
  );

  return rows.map((row) =>
    mapSummary(row, totals.get(row.id) ?? { attachedTotalCents: 0, unitCount: 0 }),
  );
}

export async function getLiquidation(
  id: string,
): Promise<LiquidationDetail | null> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("liquidations")
    .select(
      "id, customer_id, status, share_token, total_cents, client_payment_method_kind, client_payment_reference, client_payment_proof_path, client_submitted_at, confirmed_at, notes, created_at, updated_at, customers(name)",
    )
    .eq("id", id)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }
  if (!data) {
    return null;
  }

  const row = data as unknown as LiquidationDbRow;
  const { data: units, error: unitsError } = await auth.supabase
    .from("liquidatable_units")
    .select(UNIT_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("liquidation_id", id)
    .in("status", ["attached", "liquidated"])
    .order("created_at", { ascending: true });

  if (unitsError) {
    throw new Error(unitsError.message || copy.liquidations.errors.load);
  }

  const mappedUnits = ((units ?? []) as unknown as UnitDbRow[]).map(mapUnit);
  const partIds = [
    ...new Set(
      mappedUnits
        .map((unit) => unit.partId)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];

  if (partIds.length > 0) {
    const { data: parts, error: partsError } = await auth.supabase
      .from("parts")
      .select("id, brand, notes")
      .eq("workshop_id", auth.workshopId)
      .in("id", partIds);

    if (partsError) {
      throw new Error(partsError.message || copy.liquidations.errors.load);
    }

    const byId = new Map(
      (parts ?? []).map((part) => [
        part.id as string,
        {
          brand: (part.brand as string | null) ?? null,
          notes: (part.notes as string | null) ?? null,
        },
      ]),
    );

    for (const unit of mappedUnits) {
      if (!unit.partId) {
        continue;
      }
      const meta = byId.get(unit.partId);
      if (meta) {
        unit.brand = meta.brand;
        unit.notes = meta.notes;
      }
    }
  }

  const attachedTotalCents = mappedUnits.reduce(
    (sum, unit) => sum + unit.amountCents,
    0,
  );

  return {
    ...mapSummary(row, {
      attachedTotalCents,
      unitCount: mappedUnits.length,
    }),
    notes: row.notes,
    clientPaymentProofUrl: await getSignedMediaUrl(row.client_payment_proof_path),
    units: mappedUnits,
  };
}

export async function listFreeUnitsForCustomer(
  customerId: string,
): Promise<LiquidatableUnitRow[]> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("liquidatable_units")
    .select(UNIT_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("customer_id", customerId)
    .eq("status", "free")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  return ((data ?? []) as unknown as UnitDbRow[]).map(mapUnit);
}

export async function listCustomersWithFreeUnits(): Promise<
  { id: string; name: string; freeCount: number; freeTotalCents: number }[]
> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("liquidatable_units")
    .select("customer_id, amount_cents, customers(name)")
    .eq("workshop_id", auth.workshopId)
    .eq("status", "free");

  if (error) {
    throw new Error(error.message || copy.liquidations.errors.load);
  }

  const map = new Map<
    string,
    { id: string; name: string; freeCount: number; freeTotalCents: number }
  >();

  for (const row of data ?? []) {
    const id = row.customer_id as string;
    const customer = asSingle(
      row.customers as { name: string } | { name: string }[] | null,
    );
    const current = map.get(id) ?? {
      id,
      name: customer?.name ?? "—",
      freeCount: 0,
      freeTotalCents: 0,
    };
    current.freeCount += 1;
    current.freeTotalCents += row.amount_cents as number;
    map.set(id, current);
  }

  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}
