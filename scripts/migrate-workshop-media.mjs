import { createHash, randomBytes } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";

/**
 * Move workshop-media objects from {userId}/… to {workshopId}/…
 * after DB path rewrites in tenancy-migrate.sql.
 *
 * Usage:
 *   node --env-file=.env scripts/migrate-workshop-media.mjs
 */
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const connectionString = process.env.DATABASE_URL;

  if (!url || !serviceKey || !connectionString) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DATABASE_URL are required.",
    );
  }

  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });
  await pg.connect();

  const { rows: mappings } = await pg.query(`
    select wm.user_id::text as user_id, wm.workshop_id::text as workshop_id
    from public.workshop_members wm
    where wm.role = 'owner'
  `);
  await pg.end();

  if (mappings.length === 0) {
    console.log("No workshop owners found; nothing to move.");
    return;
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const bucket = "workshop-media";
  let moved = 0;
  let skipped = 0;

  for (const { user_id: userId, workshop_id: workshopId } of mappings) {
    if (userId === workshopId) {
      skipped += 1;
      continue;
    }

    const files = [];
    async function walk(prefix) {
      const { data, error } = await supabase.storage
        .from(bucket)
        .list(prefix, { limit: 1000 });
      if (error) {
        throw error;
      }
      for (const entry of data ?? []) {
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.id && entry.metadata) {
          files.push(path);
        } else {
          await walk(path);
        }
      }
    }

    try {
      await walk(userId);
    } catch (err) {
      console.warn(`List failed for ${userId}:`, err.message ?? err);
      continue;
    }

    if (files.length === 0) {
      console.log(`No objects under ${userId}/`);
      continue;
    }

    console.log(
      `User ${userId}: ${files.length} object(s) → workshop ${workshopId}`,
    );

    for (const fromPath of files) {
      const toPath = `${workshopId}${fromPath.slice(userId.length)}`;
      const { error: moveError } = await supabase.storage
        .from(bucket)
        .move(fromPath, toPath);
      if (moveError) {
        if (/not found|does not exist/i.test(moveError.message)) {
          skipped += 1;
          continue;
        }
        console.warn(`Move failed ${fromPath} → ${toPath}:`, moveError.message);
        continue;
      }
      moved += 1;
    }
  }

  console.log(`Done. Moved ${moved}, skipped ${skipped}.`);
  void createHash;
  void randomBytes;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
