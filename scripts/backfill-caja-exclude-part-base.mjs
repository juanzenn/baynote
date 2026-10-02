#!/usr/bin/env node
/**
 * One-shot: strip part_base from existing Caja liquidation credits (ADR 0009).
 *
 * Caja credits must exclude shop-recovery (part_base). Sets each
 * liquidation_credit.amount_cents to the sum of liquidated non-base units.
 * Deletes the credit when that sum is 0. Idempotent (absolute target amount).
 *
 * Run AFTER `npm run db:push` (and ideally after db:backfill-owe so shop
 * lines exist, though this script only needs liquidatable_units).
 *
 * Usage:
 *   node --env-file=.env scripts/backfill-caja-exclude-part-base.mjs \
 *     --confirm-backfill-caja-exclude-part-base
 *
 * Requires DATABASE_URL (Session pooler, same as drizzle-kit).
 */

import pg from "pg";

function fail(message) {
  console.error(`backfill-caja-exclude-part-base: ${message}`);
  process.exit(1);
}

if (!process.argv.includes("--confirm-backfill-caja-exclude-part-base")) {
  fail(
    "Refusing to run. Pass --confirm-backfill-caja-exclude-part-base after reviewing Caja credits.",
  );
}

const url = process.env.DATABASE_URL;
if (!url) {
  fail("DATABASE_URL is required.");
}

const client = new pg.Client({ connectionString: url });

async function tableExists(name) {
  const { rows } = await client.query(
    `select 1 from information_schema.tables
     where table_schema = 'public' and table_name = $1`,
    [name],
  );
  return rows.length > 0;
}

async function main() {
  await client.connect();

  for (const name of ["caja_movements", "liquidatable_units"]) {
    if (!(await tableExists(name))) {
      fail(`${name} is missing. Run npm run db:push first.`);
    }
  }

  const before = await client.query(
    `select
       count(*)::int as n,
       coalesce(sum(amount_cents), 0)::bigint as total
     from caja_movements
     where kind = 'liquidation_credit'
       and liquidation_id is not null`,
  );
  console.log(
    `liquidation credits before: ${before.rows[0].n} (sum ${before.rows[0].total})`,
  );

  const targets = await client.query(
    `select
       m.id,
       m.amount_cents as old_amount,
       coalesce(
         (
           select sum(u.amount_cents)::int
           from liquidatable_units u
           where u.liquidation_id = m.liquidation_id
             and u.status = 'liquidated'
             and u.kind <> 'part_base'
             and u.amount_cents > 0
         ),
         0
       ) as new_amount
     from caja_movements m
     where m.kind = 'liquidation_credit'
       and m.liquidation_id is not null`,
  );

  let updated = 0;
  let deleted = 0;
  let unchanged = 0;

  for (const row of targets.rows) {
    const newAmount = Number(row.new_amount);
    const oldAmount = Number(row.old_amount);
    if (newAmount === oldAmount) {
      unchanged += 1;
      continue;
    }
    if (newAmount <= 0) {
      await client.query(`delete from caja_movements where id = $1`, [row.id]);
      deleted += 1;
      continue;
    }
    await client.query(
      `update caja_movements
       set amount_cents = $2, updated_at = now()
       where id = $1`,
      [row.id, newAmount],
    );
    updated += 1;
  }

  console.log(`updated credits: ${updated}`);
  console.log(`deleted zero-credit rows: ${deleted}`);
  console.log(`unchanged: ${unchanged}`);

  const after = await client.query(
    `select
       count(*)::int as n,
       coalesce(sum(amount_cents), 0)::bigint as total
     from caja_movements
     where kind = 'liquidation_credit'
       and liquidation_id is not null`,
  );
  console.log(
    `liquidation credits after: ${after.rows[0].n} (sum ${after.rows[0].total})`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await client.end().catch(() => {});
  });
