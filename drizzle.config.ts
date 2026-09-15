import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env" });

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error(
    "DATABASE_URL is required for drizzle-kit. Use the Supabase Session pooler URI (port 5432), not Transaction (6543) and not a silent localhost fallback.",
  );
}
if (/:(6543)(\/|$|\?)/.test(url)) {
  throw new Error(
    "DATABASE_URL is the Transaction pooler (port 6543). drizzle-kit push needs Session pooler (…pooler.supabase.com:5432) or a working direct connection.",
  );
}

export default defineConfig({
  schema: "./db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url },
  schemaFilter: ["public"],
  strict: true,
  verbose: true,
  entities: {
    roles: {
      provider: "supabase",
    },
  },
});
