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
 *   node --env-file=.env scripts/backfill-caja-liquidation-credits.mjs --dry-run
 *   node --env-file=.env scripts/backfill-caja-liquidation-credits.mjs \
 *     --confirm-backfill-caja [--workshop=<uuid>]
 *
 * Requires DATABASE_URL (Session pooler, same as drizzle-kit).
 */

import pg from "pg";

function arg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  return process.argv.includes(`--${name}`) ? true : null;
}

function fail(message) {
  console.error(`backfill-caja: ${message}`);
  process.exit(1);
}

const dryRun = Boolean(arg("dry-run"));
const confirmed = Boolean(arg("confirm-backfill-caja"));
const workshopId = arg("workshop");
if (workshopId === true || (workshopId != null && typeof workshopId !== "string")) {
  fail("Pass --workshop=<uuid>.");
}
if (!dryRun && !confirmed) {
  fail(
    "Refusing to write. Pass --confirm-backfill-caja, or --dry-run to inspect.",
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

function workshopFilter(alias, params) {
  if (!workshopId) return "";
  params.push(workshopId);
  return ` and ${alias}.workshop_id = $${params.length}`;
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

  if (workshopId) console.log(`scoped to workshop: ${workshopId}`);
  if (dryRun) console.log("dry-run: no writes");

  const eligibleParams = [];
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
       )${workshopFilter("l", eligibleParams)}`,
    eligibleParams,
  );
  console.log(`completed liquidaciones with non-base units: ${eligible.rows[0].n}`);

  const existingParams = [];
  const existing = await client.query(
    `select count(*)::int as n
     from caja_movements m
     where m.kind = 'liquidation_credit'
       and m.liquidation_id is not null${workshopFilter("m", existingParams)}`,
    existingParams,
  );
  console.log(`existing liquidation credits: ${existing.rows[0].n}`);

  const pendingParams = [];
  const pendingSql = `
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
       )${workshopFilter("l", pendingParams)}`;

  const pendingCount = await client.query(
    `select count(*)::int as n ${pendingSql}`,
    pendingParams,
  );
  console.log(`pending credit inserts: ${pendingCount.rows[0].n}`);

  const sampleParams = [...pendingParams];
  const sample = await client.query(
    `select l.id as liquidation_id, l.workshop_id, credit.amount_cents
     ${pendingSql}
     order by l.created_at
     limit 20`,
    sampleParams,
  );
  for (const row of sample.rows) {
    console.log(
      `  liquidation=${row.liquidation_id} workshop=${row.workshop_id} amount_cents=${row.amount_cents}`,
    );
  }

  if (dryRun) return;

  await client.query("begin");
  try {
    const insertParams = [];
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
         )${workshopFilter("l", insertParams)}
       returning id`,
      insertParams,
    );
    await client.query("commit");
    console.log(`inserted credits: ${inserted.rowCount}`);
  } catch (err) {
    await client.query("rollback");
    throw err;
  }

  const afterParams = [];
  const after = await client.query(
    `select count(*)::int as n
     from caja_movements m
     where m.kind = 'liquidation_credit'${workshopFilter("m", afterParams)}`,
    afterParams,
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
