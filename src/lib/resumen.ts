import "server-only";

import {
  memberMonthSummaryCents,
  monthIncomeCents,
  unpaidOwedCents,
} from "@/lib/calculations/resumen";
import {
  type CajaLedger,
  type CajaMovementRow,
  getCajaLedger,
} from "@/lib/caja";
import { copy } from "@/lib/copy";
import type {
  PayableOweAssigneeKind,
  PayableOweKind,
  PayableOweStatus,
} from "@/lib/economics-types";
import type { OweLineRow } from "@/lib/owe-line-types";
import {
  isManagerRole,
  requireWorkshop,
  requireWorkshopManager,
} from "@/lib/workshop";

export type OwnerResumenView = {
  role: "owner";
  monthIncomeCents: number;
  unpaidMembersCents: number;
  unpaidProvidersCents: number;
  unpaidFreeCents: number;
  ledger: CajaLedger;
};

export type MemberResumenView = {
  role: "member";
  monthEarnedCents: number;
  unpaidTotalCents: number;
  unpaid: OweLineRow[];
  paid: OweLineRow[];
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

type MovementAmountRow = {
  kind: string;
  direction: string;
  amount_cents: number;
  created_at: string;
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

async function getOwnerResumen(pageInput: number): Promise<OwnerResumenView> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const [{ data: movements, error: movError }, { data: lines, error: linesError }, ledger] =
    await Promise.all([
      auth.supabase
        .from("caja_movements")
        .select("kind, direction, amount_cents, created_at")
        .eq("workshop_id", auth.workshopId),
      auth.supabase
        .from("payable_owe_lines")
        .select("amount_cents, status, assignee_kind")
        .eq("workshop_id", auth.workshopId)
        .in("status", ["free", "assigned"]),
      getCajaLedger(pageInput),
    ]);

  if (movError) {
    throw new Error(movError.message || copy.resumen.errors.load);
  }
  if (linesError) {
    throw new Error(linesError.message || copy.resumen.errors.load);
  }

  const income = monthIncomeCents(
    ((movements as MovementAmountRow[] | null) ?? []).map((row) => ({
      kind: row.kind,
      direction: row.direction,
      amountCents: row.amount_cents,
      createdAt: row.created_at,
    })),
  );

  const owed = unpaidOwedCents(
    (lines ?? []).map((row) => ({
      amountCents: row.amount_cents as number,
      status: row.status as string,
      assigneeKind: (row.assignee_kind as string | null) ?? null,
    })),
  );

  return {
    role: "owner",
    monthIncomeCents: income,
    unpaidMembersCents: owed.unpaidMembersCents,
    unpaidProvidersCents: owed.unpaidProvidersCents,
    unpaidFreeCents: owed.unpaidFreeCents,
    ledger,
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
  const summary = memberMonthSummaryCents(rows);

  return {
    role: "member",
    monthEarnedCents: summary.monthEarnedCents,
    unpaidTotalCents: summary.unpaidCents,
    unpaid,
    paid,
  };
}

/** Owner workshop dashboard or member self earnings. */
export async function getResumenView(pageInput = 1): Promise<ResumenView> {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  if (isManagerRole(auth.role)) {
    return getOwnerResumen(pageInput);
  }
  return getMemberResumen();
}

export type { CajaMovementRow };
