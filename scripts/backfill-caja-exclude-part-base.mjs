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
 *   node --env-file=.env scripts/backfill-caja-exclude-part-base.mjs --dry-run
 *   node --env-file=.env scripts/backfill-caja-exclude-part-base.mjs \
 *     --confirm-backfill-caja-exclude-part-base [--workshop=<uuid>]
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
  console.error(`backfill-caja-exclude-part-base: ${message}`);
  process.exit(1);
}

const dryRun = Boolean(arg("dry-run"));
const confirmed = Boolean(arg("confirm-backfill-caja-exclude-part-base"));
const workshopId = arg("workshop");
if (workshopId === true || (workshopId != null && typeof workshopId !== "string")) {
  fail("Pass --workshop=<uuid>.");
}
if (!dryRun && !confirmed) {
  fail(
    "Refusing to write. Pass --confirm-backfill-caja-exclude-part-base, or --dry-run to inspect.",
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

  if (workshopId) console.log(`scoped to workshop: ${workshopId}`);
  if (dryRun) console.log("dry-run: no writes");

  const scopeParams = workshopId ? [workshopId] : [];
  const scopeSql = workshopId ? " and m.workshop_id = $1" : "";

  const before = await client.query(
    `select
       count(*)::int as n,
       coalesce(sum(amount_cents), 0)::bigint as total
     from caja_movements m
     where m.kind = 'liquidation_credit'
       and m.liquidation_id is not null${scopeSql}`,
    scopeParams,
  );
  console.log(
    `liquidation credits before: ${before.rows[0].n} (sum ${before.rows[0].total})`,
  );

  const targets = await client.query(
    `select
       m.id,
       m.workshop_id,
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
       and m.liquidation_id is not null${scopeSql}`,
    scopeParams,
  );

  let wouldUpdate = 0;
  let wouldDelete = 0;
  let unchanged = 0;
  const sample = [];

  for (const row of targets.rows) {
    const newAmount = Number(row.new_amount);
    const oldAmount = Number(row.old_amount);
    if (newAmount === oldAmount) {
      unchanged += 1;
      continue;
    }
    if (newAmount <= 0) {
      wouldDelete += 1;
      if (sample.length < 20) {
        sample.push(`  delete id=${row.id} workshop=${row.workshop_id} old=${oldAmount}`);
      }
      continue;
    }
    wouldUpdate += 1;
    if (sample.length < 20) {
      sample.push(
        `  update id=${row.id} workshop=${row.workshop_id} ${oldAmount} -> ${newAmount}`,
      );
    }
  }

  console.log(`would update: ${wouldUpdate}`);
  console.log(`would delete (zero credit): ${wouldDelete}`);
  console.log(`unchanged: ${unchanged}`);
  for (const line of sample) console.log(line);

  if (dryRun) return;

  await client.query("begin");
  try {
    let updated = 0;
    let deleted = 0;

    for (const row of targets.rows) {
      const newAmount = Number(row.new_amount);
      const oldAmount = Number(row.old_amount);
      if (newAmount === oldAmount) continue;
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

    await client.query("commit");
    console.log(`updated credits: ${updated}`);
    console.log(`deleted zero-credit rows: ${deleted}`);
  } catch (err) {
    await client.query("rollback");
    throw err;
  }

  const after = await client.query(
    `select
       count(*)::int as n,
       coalesce(sum(amount_cents), 0)::bigint as total
     from caja_movements m
     where m.kind = 'liquidation_credit'
       and m.liquidation_id is not null${scopeSql}`,
    scopeParams,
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
