#!/usr/bin/env node
/**
 * One-shot: credit Caja for every completed liquidación (ADR 0009 / #176).
 *
 * Inserts `liquidation_credit` movements for completed liquidaciones.
 * Credit amount = sum of liquidated units excluding `part_base` (shop recovery).
 * Idempotent via unique (workshop_id, liquidation_id).
 *
 * Run AFTER `npm run db:push` so `caja_movements` exists.
 * For shops that already have full-total credits, also run
 * `npm run db:backfill-caja-exclude-part-base`.
 *
 * Usage:
 *   node --env-file=.env scripts/backfill-caja-liquidation-credits.mjs \
 *     --confirm-backfill-caja
 *
 * Requires DATABASE_URL (Session pooler, same as drizzle-kit).
 */

import pg from "pg";

function fail(message) {
  console.error(`backfill-caja: ${message}`);
  process.exit(1);
}

if (!process.argv.includes("--confirm-backfill-caja")) {
  fail(
    "Refusing to run. Pass --confirm-backfill-caja after reviewing completed liquidaciones.",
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

  if (!(await tableExists("caja_movements"))) {
    fail("caja_movements is missing. Run npm run db:push first.");
  }
  if (!(await tableExists("liquidations"))) {
    fail("liquidations table is missing.");
  }
  if (!(await tableExists("liquidatable_units"))) {
    fail("liquidatable_units table is missing.");
  }

  const eligible = await client.query(
    `select count(*)::int as n
     from liquidations l
     where l.status = 'completed'
       and exists (
         select 1
         from liquidatable_units u
         where u.liquidation_id = l.id
           and u.status = 'liquidated'
           and u.kind <> 'part_base'
           and u.amount_cents > 0
       )`,
  );
  console.log(`completed liquidaciones with non-base units: ${eligible.rows[0].n}`);

  const existing = await client.query(
    `select count(*)::int as n
     from caja_movements
     where kind = 'liquidation_credit'
       and liquidation_id is not null`,
  );
  console.log(`existing liquidation credits: ${existing.rows[0].n}`);

  const inserted = await client.query(
    `insert into caja_movements (
       workshop_id,
       created_by,
       direction,
       kind,
       amount_cents,
       liquidation_id,
       created_at,
       updated_at
     )
     select
       l.workshop_id,
       coalesce(l.confirmed_by, l.created_by),
       'credit',
       'liquidation_credit',
       credit.amount_cents,
       l.id,
       coalesce(l.confirmed_at, l.updated_at, l.created_at),
       now()
     from liquidations l
     join lateral (
       select coalesce(sum(u.amount_cents), 0)::int as amount_cents
       from liquidatable_units u
       where u.liquidation_id = l.id
         and u.status = 'liquidated'
         and u.kind <> 'part_base'
         and u.amount_cents > 0
     ) credit on credit.amount_cents > 0
     where l.status = 'completed'
       and not exists (
         select 1
         from caja_movements m
         where m.workshop_id = l.workshop_id
           and m.liquidation_id = l.id
       )
     returning id`,
  );

  console.log(`inserted credits: ${inserted.rowCount}`);

  const after = await client.query(
    `select count(*)::int as n
     from caja_movements
     where kind = 'liquidation_credit'`,
  );
  console.log(`liquidation credits after: ${after.rows[0].n}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await client.end().catch(() => {});
  });
