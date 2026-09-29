import "server-only";

import {
  paymentMethodKinds,
  type PaymentDestinationRow,
  type PaymentMethodKind,
} from "@/lib/economics-types";
import { requireWorkshopOwner } from "@/lib/workshop";

type PaymentMethodDbRow = {
  id: string;
  kind: PaymentMethodKind;
  enabled: boolean;
  banco: string | null;
  telefono: string | null;
  cedula: string | null;
  numero_cuenta: string | null;
  email: string | null;
  binance_id: string | null;
  member_user_id?: string;
};

export type DestinosMember = {
  userId: string;
  displayName: string | null;
  email: string | null;
  role: "owner" | "member";
  enabledCount: number;
};

function mapRow(row: PaymentMethodDbRow): PaymentDestinationRow {
  return {
    id: row.id,
    kind: row.kind,
    enabled: row.enabled,
    banco: row.banco,
    telefono: row.telefono,
    cedula: row.cedula,
    numeroCuenta: row.numero_cuenta,
    email: row.email,
    binanceId: row.binance_id,
  };
}

function emptyMethod(kind: PaymentMethodKind): PaymentDestinationRow {
  return {
    id: "",
    kind,
    enabled: false,
    banco: null,
    telefono: null,
    cedula: null,
    numeroCuenta: null,
    email: null,
    binanceId: null,
  };
}

const SELECT =
  "id, kind, enabled, banco, telefono, cedula, numero_cuenta, email, binance_id";

/**
 * Owner-visible member destinations ordered by kind catalog.
 * Missing kinds are virtual until saved.
 */
export async function listMemberPaymentMethods(
  memberUserId: string,
): Promise<PaymentDestinationRow[]> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return paymentMethodKinds.map(emptyMethod);
  }

  const { data, error } = await auth.supabase
    .from("member_payment_methods")
    .select(SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("member_user_id", memberUserId);

  if (error) {
    console.error(
      "[member-payment-methods] select failed:",
      error.message,
      error.code,
    );
    return paymentMethodKinds.map(emptyMethod);
  }

  const byKind = new Map(
    ((data ?? []) as PaymentMethodDbRow[]).map((row) => [
      row.kind,
      mapRow(row),
    ]),
  );

  return paymentMethodKinds.map(
    (kind) => byKind.get(kind) ?? emptyMethod(kind),
  );
}

/** Members with a count of enabled outbound destinations. */
export async function listDestinosMembers(): Promise<DestinosMember[]> {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    return [];
  }

  const [{ data: members, error: membersError }, { data: methods, error: methodsError }] =
    await Promise.all([
      auth.supabase
        .from("workshop_members")
        .select("user_id, role, profiles(display_name, email)")
        .eq("workshop_id", auth.workshopId)
        .order("created_at", { ascending: true }),
      auth.supabase
        .from("member_payment_methods")
        .select("member_user_id, enabled")
        .eq("workshop_id", auth.workshopId)
        .eq("enabled", true),
    ]);

  if (membersError) {
    throw new Error(membersError.message);
  }
  if (methodsError) {
    console.error(
      "[member-payment-methods] count select failed:",
      methodsError.message,
    );
  }

  const enabledByMember = new Map<string, number>();
  for (const row of methods ?? []) {
    const userId = row.member_user_id as string;
    enabledByMember.set(userId, (enabledByMember.get(userId) ?? 0) + 1);
  }

  return (members ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const typed = profile as
      | { display_name: string | null; email: string | null }
      | null
      | undefined;
    const userId = row.user_id as string;
    return {
      userId,
      displayName: typed?.display_name ?? null,
      email: typed?.email ?? null,
      role: row.role as "owner" | "member",
      enabledCount: enabledByMember.get(userId) ?? 0,
    };
  });
}

export async function getDestinosMember(
  memberUserId: string,
): Promise<DestinosMember | null> {
  const members = await listDestinosMembers();
  return members.find((member) => member.userId === memberUserId) ?? null;
}
