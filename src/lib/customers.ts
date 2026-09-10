import "server-only";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";
import { withWorkshopCache } from "@/lib/workshop-cache";

export type CustomerRecord = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  preferredContact: "phone" | "email" | "either";
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  preferred_contact: "phone" | "email" | "either";
  status: "active" | "archived";
  created_at: string;
  updated_at: string;
};

function mapCustomer(row: CustomerRow): CustomerRecord {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    notes: row.notes,
    preferredContact: row.preferred_contact,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const customerSelect =
  "id, name, phone, email, address, notes, preferred_contact, status, created_at, updated_at";

async function loadCustomers(
  userId: string,
  accessToken: string,
  status: "active" | "archived",
): Promise<CustomerRecord[]> {
  const supabase = createAuthedClient(accessToken);

  const { data, error } = await supabase
    .from("customers")
    .select(customerSelect)
    .eq("user_id", userId)
    .eq("status", status)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.customers.errors.load);
  }

  return (data as CustomerRow[]).map(mapCustomer);
}

async function loadCustomer(
  userId: string,
  accessToken: string,
  id: string,
): Promise<CustomerRecord | null> {
  const supabase = createAuthedClient(accessToken);
  const { data, error } = await supabase
    .from("customers")
    .select(customerSelect)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.customers.errors.load);
  }

  return data ? mapCustomer(data as CustomerRow) : null;
}

export async function listCustomers(status: "active" | "archived" = "active") {
  if (!getSupabasePublicEnv()) {
    return [] as CustomerRecord[];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["customers-list", user.id, status],
    [cacheTags.customers(user.id)],
    () => loadCustomers(user.id, accessToken, status),
  );
}

export async function getCustomer(id: string) {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return null;
  }

  const { user, accessToken } = ctx;

  return withWorkshopCache(
    ["customer", user.id, id],
    [cacheTags.customers(user.id)],
    () => loadCustomer(user.id, accessToken, id),
  );
}
