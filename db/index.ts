import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/**
 * Direct Postgres connection. This uses DATABASE_URL and bypasses RLS.
 * Use only for migrations and admin tasks — never for user CRUD.
 */
export function createAdminDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is required for Drizzle admin connections. User CRUD must use the cookie-scoped Supabase client instead.",
    );
  }

  const client = postgres(url, { prepare: false });
  return drizzle(client, { schema });
}
