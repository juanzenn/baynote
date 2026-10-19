import "server-only";

import {
  paymentMethodKinds,
  type PaymentDestinationRow,
  type PaymentMethodKind,
  type ServiceProviderKind,
} from "@/lib/economics-types";
import { requireWorkshopManager } from "@/lib/workshop";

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
};

export type ProviderRow = {
  id: string;
  name: string;
  kind: ServiceProviderKind;
  notes: string | null;
  status: "active" | "archived";
  enabledDestinationCount: number;
  createdAt: string;
};

function mapMethod(row: PaymentMethodDbRow): PaymentDestinationRow {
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

const METHOD_SELECT =
  "id, kind, enabled, banco, telefono, cedula, numero_cuenta, email, binance_id";

export async function listProviders(opts?: {
  includeArchived?: boolean;
}): Promise<ProviderRow[]> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return [];
  }

  let query = auth.supabase
    .from("service_providers")
    .select("id, name, kind, notes, status, created_at")
    .eq("workshop_id", auth.workshopId)
    .order("name", { ascending: true });

  if (!opts?.includeArchived) {
    query = query.eq("status", "active");
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const ids = (data ?? []).map((row) => row.id as string);
  const enabledByProvider = new Map<string, number>();

  if (ids.length > 0) {
    const { data: methods, error: methodsError } = await auth.supabase
      .from("provider_payment_methods")
      .select("provider_id, enabled")
      .eq("workshop_id", auth.workshopId)
      .eq("enabled", true)
      .in("provider_id", ids);

    if (methodsError) {
      console.error(
        "[provider-payment-methods] count select failed:",
        methodsError.message,
      );
    } else {
      for (const row of methods ?? []) {
        const providerId = row.provider_id as string;
        enabledByProvider.set(
          providerId,
          (enabledByProvider.get(providerId) ?? 0) + 1,
        );
      }
    }
  }

  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    kind: row.kind as ServiceProviderKind,
    notes: (row.notes as string | null) ?? null,
    status: row.status as "active" | "archived",
    enabledDestinationCount: enabledByProvider.get(row.id as string) ?? 0,
    createdAt: row.created_at as string,
  }));
}

export async function getProvider(
  providerId: string,
): Promise<(ProviderRow & { methods: PaymentDestinationRow[] }) | null> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return null;
  }

  const { data, error } = await auth.supabase
    .from("service_providers")
    .select("id, name, kind, notes, status, created_at")
    .eq("id", providerId)
    .eq("workshop_id", auth.workshopId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    return null;
  }

  const { data: methods, error: methodsError } = await auth.supabase
    .from("provider_payment_methods")
    .select(METHOD_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("provider_id", providerId);

  if (methodsError) {
    console.error(
      "[provider-payment-methods] select failed:",
      methodsError.message,
    );
  }

  const byKind = new Map(
    ((methods ?? []) as PaymentMethodDbRow[]).map((row) => [
      row.kind,
      mapMethod(row),
    ]),
  );
  const filled = paymentMethodKinds.map(
    (kind) => byKind.get(kind) ?? emptyMethod(kind),
  );

  return {
    id: data.id as string,
    name: data.name as string,
    kind: data.kind as ServiceProviderKind,
    notes: (data.notes as string | null) ?? null,
    status: data.status as "active" | "archived",
    enabledDestinationCount: filled.filter((m) => m.enabled && m.id).length,
    createdAt: data.created_at as string,
    methods: filled,
  };
}

export function emptyProviderMethods(): PaymentDestinationRow[] {
  return paymentMethodKinds.map(emptyMethod);
}

/**
 * Enabled payment destinations for one provider (owner pay UX).
 */
export async function listProviderPaymentMethods(
  providerId: string,
): Promise<PaymentDestinationRow[]> {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    return [];
  }

  const { data, error } = await auth.supabase
    .from("provider_payment_methods")
    .select(METHOD_SELECT)
    .eq("workshop_id", auth.workshopId)
    .eq("provider_id", providerId)
    .eq("enabled", true);

  if (error) {
    console.error(
      "[provider-payment-methods] list enabled failed:",
      error.message,
    );
    return [];
  }

  return ((data ?? []) as PaymentMethodDbRow[]).map(mapMethod);
}
