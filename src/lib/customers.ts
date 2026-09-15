import "server-only";

import { copy } from "@/lib/copy";
import { getSupabasePublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { lookupWorkshopId } from "@/lib/workshop";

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

export async function listCustomers(status: "active" | "archived" = "active") {
  if (!getSupabasePublicEnv()) {
    return [] as CustomerRecord[];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return [];
  }

  const { data, error } = await supabase
    .from("customers")
    .select(customerSelect)
    .eq("workshop_id", workshopId)
    .eq("status", status)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || copy.customers.errors.load);
  }

  return (data as CustomerRow[]).map(mapCustomer);
}

export async function getCustomer(id: string) {
  if (!getSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const workshopId = await lookupWorkshopId(supabase, user.id);
  if (!workshopId) {
    return null;
  }

  const { data, error } = await supabase
    .from("customers")
    .select(customerSelect)
    .eq("workshop_id", workshopId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || copy.customers.errors.load);
  }

  return data ? mapCustomer(data as CustomerRow) : null;
}
