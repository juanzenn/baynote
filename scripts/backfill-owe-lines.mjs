#!/usr/bin/env node
/**
 * One-shot: create payable owe lines for liquidated units (ADR 0009 / #178).
 *
 * For each liquidated unit:
 * - labor → split via labor_assignments.share_bps (member → assigned; named worker → free)
 * - part_markup / part_delivery → free line for full amount
 * - part_base → shop recovery line (never assignable)
 *
 * Idempotent via unique indexes on payable_owe_lines.
 *
 * Run AFTER `npm run db:push` so `payable_owe_lines` exists.
 *
 * Usage:
 *   node --env-file=.env scripts/backfill-owe-lines.mjs --confirm-backfill-owe
 *
 * Requires DATABASE_URL (Session pooler, same as drizzle-kit).
 */

import pg from "pg";

function fail(message) {
  console.error(`backfill-owe: ${message}`);
  process.exit(1);
}

if (!process.argv.includes("--confirm-backfill-owe")) {
  fail(
    "Refusing to run. Pass --confirm-backfill-owe after reviewing liquidated units.",
  );
}

const url = process.env.DATABASE_URL;
if (!url) {
  fail("DATABASE_URL is required.");
}

function roundHalfUp(numerator, denominator) {
  if (denominator === 0) {
    throw new Error("division by zero");
  }
  if (numerator >= 0) {
    return Math.trunc((numerator + Math.trunc(denominator / 2)) / denominator);
  }
  return -Math.trunc((-numerator + Math.trunc(denominator / 2)) / denominator);
}

function laborShareCents(laborTotalCents, shareBps) {
  if (
    !Number.isInteger(laborTotalCents) ||
    laborTotalCents < 0 ||
    !Number.isInteger(shareBps) ||
    shareBps <= 0 ||
    shareBps > 10_000
  ) {
    return 0;
  }
  return roundHalfUp(laborTotalCents * shareBps, 10_000);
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

  for (const name of [
    "payable_owe_lines",
    "liquidatable_units",
    "labor_assignments",
  ]) {
    if (!(await tableExists(name))) {
      fail(`${name} is missing. Run npm run db:push first.`);
    }
  }

  const units = await client.query(
    `select
       u.id,
       u.workshop_id,
       u.liquidation_id,
       u.kind,
       u.label,
       u.amount_cents,
       u.labor_entry_id,
       coalesce(l.confirmed_by, l.created_by) as created_by
     from liquidatable_units u
     join liquidations l on l.id = u.liquidation_id
     where u.status = 'liquidated'
       and u.liquidation_id is not null
       and u.kind in ('labor', 'part_markup', 'part_delivery', 'part_base')
       and u.amount_cents > 0`,
  );
  console.log(`liquidated units eligible: ${units.rowCount}`);

  let inserted = 0;
  let skipped = 0;

  for (const unit of units.rows) {
    if (unit.kind === "part_base") {
      const result = await client.query(
        `insert into payable_owe_lines (
           workshop_id, created_by, liquidatable_unit_id, liquidation_id,
           labor_assignment_id, kind, label, amount_cents, status,
           assignee_kind, member_user_id, provider_id, worker_name_snapshot
         ) values ($1,$2,$3,$4,null,'part_base',$5,$6,'shop',null,null,null,null)
         on conflict do nothing
         returning id`,
        [
          unit.workshop_id,
          unit.created_by,
          unit.id,
          unit.liquidation_id,
          unit.label,
          unit.amount_cents,
        ],
      );
      if (result.rowCount > 0) inserted += 1;
      else skipped += 1;
      continue;
    }

    if (unit.kind === "part_markup" || unit.kind === "part_delivery") {
      const result = await client.query(
        `insert into payable_owe_lines (
           workshop_id, created_by, liquidatable_unit_id, liquidation_id,
           labor_assignment_id, kind, label, amount_cents, status,
           assignee_kind, member_user_id, provider_id, worker_name_snapshot
         ) values ($1,$2,$3,$4,null,$5,$6,$7,'free',null,null,null,null)
         on conflict do nothing
         returning id`,
        [
          unit.workshop_id,
          unit.created_by,
          unit.id,
          unit.liquidation_id,
          unit.kind,
          unit.label,
          unit.amount_cents,
        ],
      );
      if (result.rowCount > 0) inserted += 1;
      else skipped += 1;
      continue;
    }

    if (unit.kind !== "labor" || !unit.labor_entry_id) {
      skipped += 1;
      continue;
    }

    const assignments = await client.query(
      `select id, member_user_id, worker_name, share_bps
       from labor_assignments
       where workshop_id = $1 and labor_entry_id = $2`,
      [unit.workshop_id, unit.labor_entry_id],
    );

    for (const assignment of assignments.rows) {
      const amount = laborShareCents(unit.amount_cents, assignment.share_bps);
      if (amount <= 0) {
        skipped += 1;
        continue;
      }

      const memberUserId = assignment.member_user_id;
      const workerName = assignment.worker_name
        ? String(assignment.worker_name).trim()
        : "";
      const assigned = memberUserId != null;
      const label =
        assigned || !workerName
          ? unit.label
          : `${unit.label} · ${workerName}`;

      const result = await client.query(
        `insert into payable_owe_lines (
           workshop_id, created_by, liquidatable_unit_id, liquidation_id,
           labor_assignment_id, kind, label, amount_cents, status,
           assignee_kind, member_user_id, provider_id, worker_name_snapshot
         ) values (
           $1,$2,$3,$4,$5,'labor',$6,$7,
           $8,$9,$10,null,$11
         )
         on conflict do nothing
         returning id`,
        [
          unit.workshop_id,
          unit.created_by,
          unit.id,
          unit.liquidation_id,
          assignment.id,
          label,
          amount,
          assigned ? "assigned" : "free",
          assigned ? "member" : null,
          assigned ? memberUserId : null,
          assigned ? null : workerName || null,
        ],
      );
      if (result.rowCount > 0) inserted += 1;
      else skipped += 1;
    }
  }

  console.log(`inserted owe lines: ${inserted}`);
  console.log(`skipped (existing or empty): ${skipped}`);

  const after = await client.query(
    `select count(*)::int as n from payable_owe_lines`,
  );
  console.log(`payable_owe_lines total: ${after.rows[0].n}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await client.end();
  });
