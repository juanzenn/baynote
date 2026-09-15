import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Client } from "pg";

async function applyExtras() {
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

  const sqlPath = resolve(process.cwd(), "db/extras.sql");
  const sql = readFileSync(sqlPath, "utf8");

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  console.log("Applying db/extras.sql (triggers, grants, storage)…");
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
  console.log("Extras applied.");
}

applyExtras().catch((err) => {
  console.error("Failed to apply db extras:", err);
  process.exit(1);
});
