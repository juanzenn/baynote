import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Client } from "pg";

async function applyTenancyMigrate() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is required. Use the Supabase Session pooler URI (port 5432).",
    );
  }
  if (/:(6543)(\/|$|\?)/.test(connectionString)) {
    throw new Error(
      "DATABASE_URL is the Transaction pooler (port 6543). Use Session pooler (…pooler.supabase.com:5432).",
    );
  }

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    const { rows } = await client.query(
      `select to_regclass('public.profiles') is not null as has_profiles`,
    );
    if (!rows[0]?.has_profiles) {
      console.log(
        "Skipping tenancy migrate (public.profiles missing — fresh DB; run after drizzle push).",
      );
      return;
    }

    const sqlPath = resolve(process.cwd(), "db/tenancy-migrate.sql");
    const sql = readFileSync(sqlPath, "utf8");
    console.log("Applying db/tenancy-migrate.sql…");
    await client.query(sql);
    console.log("Tenancy migrate applied.");
  } finally {
    await client.end();
  }
}

applyTenancyMigrate().catch((err) => {
  console.error("Failed to apply tenancy migrate:", err);
  process.exit(1);
});
