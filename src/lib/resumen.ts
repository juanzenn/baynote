import "server-only";

import {
  memberEarningsCents,
  partsVsProfitCents,
  resumenKindTotals,
  type ResumenKindTotals,
} from "@/lib/calculations/resumen";
import { cajaBalanceCents as sumCajaBalanceCents } from "@/lib/calculations/caja";
import { copy } from "@/lib/copy";
import type {
  CajaMovementDirection,
  PayableOweAssigneeKind,
  PayableOweKind,
  PayableOweStatus,
} from "@/lib/economics-types";
import type { OweLineRow } from "@/lib/owe-line-types";
import {
  requireWorkshop,
  requireWorkshopOwner,
} from "@/lib/workshop";

export type OwnerResumenView = {
  role: "owner";
  cajaBalanceCents: number;
  unpaidPayablesCents: number;
  paidMembersCents: number;
  paidProvidersCents: number;
  utilidadWithdrawnCents: number;
  kindTotals: ResumenKindTotals;
  partsCents: number;
  profitCents: number;
  shopRecovery: OweLineRow[];
  recentPaid: OweLineRow[];
};

export type MemberResumenView = {
  role: "member";
  unpaid: OweLineRow[];
  paid: OweLineRow[];
  unpaidTotalCents: number;
  paidTotalCents: number;
};

export type ResumenView = OwnerResumenView | MemberResumenView;

type OweDbRow = {
  id: string;
  kind: PayableOweKind;
  label: string;
  amount_cents: number;
  status: PayableOweStatus;
  assignee_kind: PayableOweAssigneeKind | null;
  member_user_id: string | null;
  provider_id: string | null;
  worker_name_snapshot: string | null;
  liquidation_id: string;
  paid_at: string | null;
  created_at: string;
  member: { display_name: string | null } | { display_name: string | null }[] | null;
  provider: { name: string } | { name: string }[] | null;
  liquidations:
    | { customers: { name: string } | { name: string }[] | null }
    | { customers: { name: string } | { name: string }[] | null }[]
    | null;
};

function asSingle<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapOweRow(row: OweDbRow): OweLineRow {
  const member = asSingle(row.member);
  const provider = asSingle(row.provider);
  const liquidation = asSingle(row.liquidations);
  const customer = asSingle(liquidation?.customers);
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    amountCents: row.amount_cents,
    status: row.status,
    assigneeKind: row.assignee_kind,
    memberUserId: row.member_user_id,
    memberName: member?.display_name ?? null,
    providerId: row.provider_id,
    providerName: provider?.name ?? null,
    workerNameSnapshot: row.worker_name_snapshot,
    liquidationId: row.liquidation_id,
    customerName: customer?.name ?? null,
    paidAt: row.paid_at,
    createdAt: row.created_at,
  };
}

const OWE_SELECT =
  "id, kind, label, amount_cents, status, assignee_kind, member_user_id, provider_id, worker_name_snapshot, liquidation_id, paid_at, created_at, member:profiles!member_user_id(display_name), provider:service_providers!provider_id(name), liquidations(customers(name))";

async function getOwnerResumen(): Promise<OwnerResumenView> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const [{ data: movements, error: movError }, { data: lines, error: linesError }] =
    await Promise.all([
      auth.supabase
        .from("caja_movements")
        .select("direction, amount_cents, kind")
        .eq("workshop_id", auth.workshopId),
      auth.supabase
        .from("payable_owe_lines")
        .select(OWE_SELECT)
        .eq("workshop_id", auth.workshopId)
        .order("created_at", { ascending: false }),
    ]);

  if (movError) {
    throw new Error(movError.message || copy.resumen.errors.load);
  }
  if (linesError) {
    throw new Error(linesError.message || copy.resumen.errors.load);
  }

  const balanceCents = sumCajaBalanceCents(
    (movements ?? []).map((row) => ({
      direction: row.direction as CajaMovementDirection,
      amountCents: row.amount_cents as number,
    })),
  );

  const utilidadWithdrawnCents = (movements ?? [])
    .filter((row) => row.kind === "utilidad_retiro")
    .reduce((sum, row) => sum + (row.amount_cents as number), 0);

  const mapped = ((lines as OweDbRow[] | null) ?? []).map(mapOweRow);
  const kindTotals = resumenKindTotals(mapped);
  const { partsCents, profitCents } = partsVsProfitCents(kindTotals);

  let unpaidPayablesCents = 0;
  let paidMembersCents = 0;
  let paidProvidersCents = 0;

  for (const row of mapped) {
    if (row.status === "free" || row.status === "assigned") {
      unpaidPayablesCents += row.amountCents;
    } else if (row.status === "paid") {
      if (row.assigneeKind === "member") {
        paidMembersCents += row.amountCents;
      } else if (row.assigneeKind === "provider") {
        paidProvidersCents += row.amountCents;
      }
    }
  }

  const shopRecovery = mapped
    .filter((row) => row.status === "shop" || row.kind === "part_base")
    .slice(0, 40);
  const recentPaid = mapped
    .filter((row) => row.status === "paid")
    .slice(0, 30);

  return {
    role: "owner",
    cajaBalanceCents: balanceCents,
    unpaidPayablesCents,
    paidMembersCents,
    paidProvidersCents,
    utilidadWithdrawnCents,
    kindTotals,
    partsCents,
    profitCents,
    shopRecovery,
    recentPaid,
  };
}

async function getMemberResumen(): Promise<MemberResumenView> {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("payable_owe_lines")
    .select(OWE_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("member_user_id", auth.user.id)
    .in("status", ["assigned", "paid"])
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.resumen.errors.load);
  }

  const rows = ((data as OweDbRow[] | null) ?? []).map(mapOweRow);
  const unpaid = rows.filter((row) => row.status === "assigned");
  const paid = rows.filter((row) => row.status === "paid").slice(0, 40);
  const earnings = memberEarningsCents(rows);

  return {
    role: "member",
    unpaid,
    paid,
    unpaidTotalCents: earnings.unpaidCents,
    paidTotalCents: earnings.paidCents,
  };
}

/** Owner workshop overview or member self earnings. */
export async function getResumenView(): Promise<ResumenView> {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  if (auth.role === "owner") {
    return getOwnerResumen();
  }
  return getMemberResumen();
}
