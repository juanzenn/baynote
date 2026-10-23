import "server-only";

import { copy } from "@/lib/copy";
import type {
  PayableOweAssigneeKind,
  PayableOweKind,
  PayableOweStatus,
} from "@/lib/economics-types";
import { listMemberPaymentMethods } from "@/lib/member-payment-methods";
import type {
  FreeOweBoard,
  MemberNominaView,
  NominaBoard,
  NominaMemberGroup,
  OweLineRow,
  ProveedorPayBoard,
  ProveedorPayGroup,
  ProveedorRecentPaid,
} from "@/lib/owe-line-types";
import { listWorkshopPaymentMethods } from "@/lib/payment-methods";
import { listProviderPaymentMethods, listProviders } from "@/lib/providers";
import { parseWorkshopRole, type WorkshopRole } from "@/lib/workshop-roles";
import {
  requireWorkshop,
  requireWorkshopManager,
} from "@/lib/workshop";

export type {
  FreeOweBoard,
  MemberNominaView,
  NominaBoard,
  NominaMemberGroup,
  OweLineRow,
  ProveedorPayBoard,
  ProveedorPayGroup,
  ProveedorRecentPaid,
} from "@/lib/owe-line-types";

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

/** Owner Nómina: unpaid member-assigned lines grouped by member + recent paid. */
export async function getNominaBoard(): Promise<NominaBoard> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("payable_owe_lines")
    .select(OWE_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("assignee_kind", "member")
    .in("status", ["assigned", "paid"])
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.oweLines.errors.load);
  }

  const rows = ((data as OweDbRow[] | null) ?? []).map(mapOweRow);
  const unpaid = rows.filter((row) => row.status === "assigned");
  const recentPaid = rows.filter((row) => row.status === "paid").slice(0, 20);

  const { data: members, error: membersError } = await auth.supabase
    .from("workshop_members")
    .select("user_id, role, profiles(display_name)")
    .eq("workshop_id", auth.workshopId);

  if (membersError) {
    throw new Error(membersError.message || copy.oweLines.errors.load);
  }

  type MemberMeta = {
    displayName: string;
    role: WorkshopRole;
  };
  const memberMeta = new Map<string, MemberMeta>();
  for (const row of members ?? []) {
    const profile = asSingle(
      row.profiles as
        | { display_name: string | null }
        | { display_name: string | null }[]
        | null,
    );
    memberMeta.set(row.user_id as string, {
      displayName:
        profile?.display_name?.trim() ||
        copy.oweLines.unnamedMember,
      role: parseWorkshopRole(row.role),
    });
  }

  const byMember = new Map<string, OweLineRow[]>();
  for (const row of unpaid) {
    if (!row.memberUserId) continue;
    const list = byMember.get(row.memberUserId) ?? [];
    list.push(row);
    byMember.set(row.memberUserId, list);
  }

  const groups: NominaMemberGroup[] = [];
  for (const [memberUserId, lines] of byMember) {
    const meta = memberMeta.get(memberUserId);
    const usesWorkshopPagos = meta?.role === "owner";
    const destinations = usesWorkshopPagos
      ? (await listWorkshopPaymentMethods()).filter((m) => m.enabled && m.id)
      : (await listMemberPaymentMethods(memberUserId)).filter(
          (m) => m.enabled && m.id,
        );

    groups.push({
      memberUserId,
      memberName:
        meta?.displayName ??
        lines[0]?.memberName?.trim() ??
        copy.oweLines.unnamedMember,
      usesWorkshopPagos,
      unpaid: lines,
      unpaidTotalCents: lines.reduce((sum, line) => sum + line.amountCents, 0),
      destinations,
    });
  }

  groups.sort((a, b) => a.memberName.localeCompare(b.memberName, "es"));

  return { groups, recentPaid };
}

/** Owner Proveedores pay: free lines + unpaid provider-assigned groups. */
export async function getProveedorPayBoard(): Promise<ProveedorPayBoard> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const [
    { data, error },
    { data: freeData, error: freeError },
    { data: members, error: membersError },
    providers,
  ] = await Promise.all([
    auth.supabase
      .from("payable_owe_lines")
      .select(OWE_SELECT)
      .eq("workshop_id", auth.workshopId)
      .eq("assignee_kind", "provider")
      .eq("status", "assigned")
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("payable_owe_lines")
      .select(OWE_SELECT)
      .eq("workshop_id", auth.workshopId)
      .eq("status", "free")
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("workshop_members")
      .select("user_id, profiles(display_name)")
      .eq("workshop_id", auth.workshopId)
      .order("created_at", { ascending: true }),
    listProviders(),
  ]);

  if (error) {
    throw new Error(error.message || copy.oweLines.errors.load);
  }
  if (freeError) {
    throw new Error(freeError.message || copy.oweLines.errors.load);
  }
  if (membersError) {
    throw new Error(membersError.message || copy.oweLines.errors.load);
  }

  const unpaid = ((data as OweDbRow[] | null) ?? []).map(mapOweRow);
  const freeLines = ((freeData as OweDbRow[] | null) ?? []).map(mapOweRow);

  const byProvider = new Map<string, OweLineRow[]>();
  for (const row of unpaid) {
    if (!row.providerId) continue;
    const list = byProvider.get(row.providerId) ?? [];
    list.push(row);
    byProvider.set(row.providerId, list);
  }

  const providersWithDestinations: ProveedorPayBoard["providers"] = [];
  for (const provider of providers) {
    const destinations = (
      await listProviderPaymentMethods(provider.id)
    ).filter((m) => m.enabled && m.id);
    providersWithDestinations.push({
      id: provider.id,
      name: provider.name,
      destinations,
    });
  }

  const groups: ProveedorPayGroup[] = [];
  for (const [providerId, lines] of byProvider) {
    const providerMeta = providersWithDestinations.find(
      (p) => p.id === providerId,
    );
    groups.push({
      providerId,
      providerName:
        providerMeta?.name ??
        lines[0]?.providerName?.trim() ??
        copy.providers.title,
      unpaid: lines,
      unpaidTotalCents: lines.reduce((sum, line) => sum + line.amountCents, 0),
      destinations: providerMeta?.destinations ?? [],
    });
  }

  groups.sort((a, b) => a.providerName.localeCompare(b.providerName, "es"));

  const memberOptions = (members ?? []).map((row) => {
    const profile = asSingle(
      row.profiles as
        | { display_name: string | null }
        | { display_name: string | null }[]
        | null,
    );
    return {
      userId: row.user_id as string,
      displayName: profile?.display_name?.trim() || copy.oweLines.unnamedMember,
    };
  });

  return {
    freeLines,
    groups,
    providers: providersWithDestinations,
    members: memberOptions,
  };
}

/** Recent provider payouts for Proveedores → Resumen. */
export async function getProveedorRecentPaid(): Promise<ProveedorRecentPaid> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("payable_owe_lines")
    .select(OWE_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("assignee_kind", "provider")
    .eq("status", "paid")
    .order("paid_at", { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(error.message || copy.oweLines.errors.load);
  }

  return {
    recentPaid: ((data as OweDbRow[] | null) ?? []).map(mapOweRow),
  };
}

/**
 * Sum of free + assigned person payables (excludes shop part_base and paid).
 * Used for utilidad remainder math.
 */
export async function getUnpaidPersonPayablesCents(): Promise<number> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const { data, error } = await auth.supabase
    .from("payable_owe_lines")
    .select("amount_cents")
    .eq("workshop_id", auth.workshopId)
    .in("status", ["free", "assigned"]);

  if (error) {
    throw new Error(error.message || copy.oweLines.errors.load);
  }

  return (data ?? []).reduce(
    (sum, row) => sum + (row.amount_cents as number),
    0,
  );
}

/** Free (unassigned) owe lines + assignee options. */
export async function getFreeOweBoard(): Promise<FreeOweBoard> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    throw new Error(auth.error);
  }

  const [{ data, error }, { data: members, error: membersError }, providers] =
    await Promise.all([
      auth.supabase
        .from("payable_owe_lines")
        .select(OWE_SELECT)
        .eq("workshop_id", auth.workshopId)
        .eq("status", "free")
        .order("created_at", { ascending: false }),
      auth.supabase
        .from("workshop_members")
        .select("user_id, profiles(display_name)")
        .eq("workshop_id", auth.workshopId)
        .order("created_at", { ascending: true }),
      listProviders(),
    ]);

  if (error) {
    throw new Error(error.message || copy.oweLines.errors.load);
  }
  if (membersError) {
    throw new Error(membersError.message || copy.oweLines.errors.load);
  }

  const lines = ((data as OweDbRow[] | null) ?? []).map(mapOweRow);

  const memberOptions = (members ?? []).map((row) => {
    const profile = asSingle(
      row.profiles as
        | { display_name: string | null }
        | { display_name: string | null }[]
        | null,
    );
    return {
      userId: row.user_id as string,
      displayName: profile?.display_name?.trim() || copy.oweLines.unnamedMember,
    };
  });

  return {
    lines,
    members: memberOptions,
    providers: providers.map((p) => ({ id: p.id, name: p.name })),
  };
}

/** Thin member self-view of own assigned/paid lines. */
export async function getMyNomina(): Promise<MemberNominaView> {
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
    throw new Error(error.message || copy.oweLines.errors.load);
  }

  const rows = ((data as OweDbRow[] | null) ?? []).map(mapOweRow);
  const unpaid = rows.filter((row) => row.status === "assigned");
  const paid = rows.filter((row) => row.status === "paid").slice(0, 30);

  return {
    unpaid,
    paid,
    unpaidTotalCents: unpaid.reduce((sum, row) => sum + row.amountCents, 0),
  };
}
