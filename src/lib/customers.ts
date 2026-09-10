import "server-only";

import { unstable_cache } from "next/cache";

import { getAuthContext } from "@/lib/auth-context";
import { cacheTags } from "@/lib/cache-tags";
import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createAuthedClient } from "@/lib/supabase/authed";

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

const CUSTOMERS_REVALIDATE_SECONDS = 60;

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

export async function listCustomers(status: "active" | "archived" = "active") {
  if (!getSupabasePublicEnv()) {
    return [] as CustomerRecord[];
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return [];
  }

  const { user, accessToken } = ctx;

  return unstable_cache(
    async () => loadCustomers(user.id, accessToken, status),
    ["customers-list", user.id, status],
    {
      tags: [cacheTags.customers(user.id)],
      revalidate: CUSTOMERS_REVALIDATE_SECONDS,
    },
  )();
}

export async function getCustomer(id: string) {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return null;
  }

  const supabase = createAuthedClient(ctx.accessToken);
  const { data, error } = await supabase
    .from("customers")
    .select(customerSelect)
    .eq("user_id", ctx.user.id)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.customers.errors.load);
  }

  return data ? mapCustomer(data as CustomerRow) : null;
}
