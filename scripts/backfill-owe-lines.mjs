#!/usr/bin/env node
/**
 * One-shot: create payable owe lines for liquidated units (ADR 0009 / #178).
 *
 * For each liquidated unit:
 * - labor → split via labor_assignments.share_bps (member → assigned; named worker → free)
 * - part_markup / part_delivery → free line for full amount
 * - part_base → shop recovery line (never assignable)
 *
 * Idempotent via unique indexes + ON CONFLICT DO NOTHING (safe inside a txn;
 * catching 23505 would abort the transaction and yield 25P02 on later rows).
 *
 * Self-heals stale owe enums/checks/index (drizzle-kit push often leaves
 * `payable_owe_lines_kind_shape` without `part_base`). Prefer `npm run db:push`
 * first; this script still repairs before insert so a lone backfill works.
 *
 * Usage:
 *   node --env-file=.env scripts/backfill-owe-lines.mjs --dry-run
 *   node --env-file=.env scripts/backfill-owe-lines.mjs \
 *     --confirm-backfill-owe [--workshop=<uuid>]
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
  console.error(`backfill-owe: ${message}`);
  process.exit(1);
}

const dryRun = Boolean(arg("dry-run"));
const confirmed = Boolean(arg("confirm-backfill-owe"));
const workshopId = arg("workshop");
if (workshopId === true || (workshopId != null && typeof workshopId !== "string")) {
  fail("Pass --workshop=<uuid>.");
}
if (!dryRun && !confirmed) {
  fail(
    "Refusing to write. Pass --confirm-backfill-owe, or --dry-run to inspect.",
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
  const total = Number(laborTotalCents);
  const bps = Number(shareBps);
  if (
    !Number.isInteger(total) ||
    total < 0 ||
    !Number.isInteger(bps) ||
    bps <= 0 ||
    bps > 10_000
  ) {
    return 0;
  }
  return roundHalfUp(total * bps, 10_000);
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

async function enumHasLabel(typeName, label) {
  const { rows } = await client.query(
    `select 1
     from pg_enum e
     join pg_type t on t.oid = e.enumtypid
     where t.typname = $1 and e.enumlabel = $2`,
    [typeName, label],
  );
  return rows.length > 0;
}

/**
 * drizzle-kit push updates enums but often leaves check constraints from the
 * first create (kind_shape without part_base). Mirror extras.sql heal.
 */
async function healOweSchema() {
  let addedEnum = false;
  if (!(await enumHasLabel("payable_owe_kind", "part_base"))) {
    await client.query(
      `alter type public.payable_owe_kind add value if not exists 'part_base'`,
    );
    console.log('healed enum payable_owe_kind: added "part_base"');
    addedEnum = true;
  }
  if (!(await enumHasLabel("payable_owe_status", "shop"))) {
    await client.query(
      `alter type public.payable_owe_status add value if not exists 'shop'`,
    );
    console.log('healed enum payable_owe_status: added "shop"');
    addedEnum = true;
  }

  // New enum labels cannot be used in the same transaction that added them.
  if (addedEnum) {
    await client.query("commit");
    await client.query("begin");
  }

  await client.query(
    `drop index if exists public.payable_owe_lines_part_unit_uidx`,
  );
  await client.query(`
    create unique index payable_owe_lines_part_unit_uidx
      on public.payable_owe_lines (liquidatable_unit_id)
      where kind in ('part_markup', 'part_delivery', 'part_base')
  `);

  await client.query(`
    alter table public.payable_owe_lines
      drop constraint if exists payable_owe_lines_kind_shape
  `);
  await client.query(`
    alter table public.payable_owe_lines
      add constraint payable_owe_lines_kind_shape check (
        (kind = 'labor' and labor_assignment_id is not null)
        or (
          kind in ('part_markup', 'part_delivery', 'part_base')
          and labor_assignment_id is null
        )
      )
  `);

  await client.query(`
    alter table public.payable_owe_lines
      drop constraint if exists payable_owe_lines_status_assignee
  `);
  await client.query(`
    alter table public.payable_owe_lines
      add constraint payable_owe_lines_status_assignee check (
        (
          status = 'shop'
          and kind = 'part_base'
          and assignee_kind is null
          and member_user_id is null
          and provider_id is null
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'free'
          and kind <> 'part_base'
          and assignee_kind is null
          and member_user_id is null
          and provider_id is null
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'assigned'
          and kind <> 'part_base'
          and (
            (
              assignee_kind = 'member'
              and member_user_id is not null
              and provider_id is null
            )
            or (
              assignee_kind = 'provider'
              and provider_id is not null
              and member_user_id is null
            )
          )
          and paid_at is null
          and caja_movement_id is null
        )
        or (
          status = 'paid'
          and kind <> 'part_base'
          and (
            (
              assignee_kind = 'member'
              and member_user_id is not null
              and provider_id is null
            )
            or (
              assignee_kind = 'provider'
              and provider_id is not null
              and member_user_id is null
            )
          )
          and paid_at is not null
          and paid_by is not null
          and caja_movement_id is not null
          and payment_destination_source is not null
          and payment_destination_id is not null
          and payment_destination_kind is not null
        )
      )
  `);

  console.log(
    "healed payable_owe_lines checks (kind_shape + status_assignee) and part unique index",
  );
}

async function insertOweLine(row) {
  // ON CONFLICT DO NOTHING — do not catch 23505 inside a transaction; that
  // aborts the txn (25P02 on later statements). Partial prior runs are expected.
  try {
    const result = await client.query(
      `insert into payable_owe_lines (
         workshop_id, created_by, liquidatable_unit_id, liquidation_id,
         labor_assignment_id, kind, label, amount_cents, status,
         assignee_kind, member_user_id, provider_id, worker_name_snapshot
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict do nothing
       returning id`,
      [
        row.workshop_id,
        row.created_by,
        row.liquidatable_unit_id,
        row.liquidation_id,
        row.labor_assignment_id,
        row.kind,
        row.label,
        row.amount_cents,
        row.status,
        row.assignee_kind,
        row.member_user_id,
        row.provider_id,
        row.worker_name_snapshot,
      ],
    );
    return { inserted: (result.rowCount ?? 0) > 0 };
  } catch (err) {
    const detail = [
      err?.code,
      err?.message,
      row.kind,
      `unit=${row.liquidatable_unit_id}`,
    ]
      .filter(Boolean)
      .join(" | ");
    throw new Error(`insert failed: ${detail}`);
  }
}

async function printReview() {
  const owe = await client.query(`
    select kind::text, status::text,
           count(*)::int as n,
           coalesce(sum(amount_cents), 0)::bigint as cents
    from payable_owe_lines
    group by kind, status
    order by kind, status
  `);
  console.log("payable_owe_lines by kind/status:");
  if (owe.rowCount === 0) {
    console.log("  (empty)");
  } else {
    for (const row of owe.rows) {
      console.log(
        `  ${row.kind}/${row.status}: ${row.n} rows, ${row.cents} cents`,
      );
    }
  }

  const missingBase = await client.query(`
    select count(*)::int as n
    from liquidatable_units u
    where u.status = 'liquidated'
      and u.liquidation_id is not null
      and u.kind = 'part_base'
      and u.amount_cents > 0
      and not exists (
        select 1 from payable_owe_lines o
        where o.liquidatable_unit_id = u.id and o.kind = 'part_base'
      )
  `);
  console.log(
    `liquidated part_base units still without shop line: ${missingBase.rows[0].n}`,
  );

  if (await tableExists("caja_movements")) {
    const caja = await client.query(`
      select kind::text,
             count(*)::int as n,
             coalesce(sum(amount_cents), 0)::bigint as cents
      from caja_movements
      group by kind
      order by kind
    `);
    console.log("caja_movements by kind:");
    for (const row of caja.rows) {
      console.log(`  ${row.kind}: ${row.n} rows, ${row.cents} cents`);
    }

    // Spot-check: liquidation credits should match sum of units excluding part_base.
    const drift = await client.query(`
      with expected as (
        select l.id as liquidation_id,
               coalesce(sum(u.amount_cents) filter (where u.kind <> 'part_base'), 0)::bigint as cents
        from liquidations l
        left join liquidatable_units u
          on u.liquidation_id = l.id and u.status = 'liquidated'
        where l.status = 'completed'
        group by l.id
      ),
      credits as (
        select liquidation_id, amount_cents::bigint as cents
        from caja_movements
        where kind = 'liquidation_credit'
          and liquidation_id is not null
      )
      select count(*)::int as mismatched
      from expected e
      join credits c on c.liquidation_id = e.liquidation_id
      where c.cents <> e.cents
    `);
    console.log(
      `caja liquidation_credit vs units (ex-part_base) mismatches: ${drift.rows[0].mismatched}`,
    );
  }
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

  if (workshopId) console.log(`scoped to workshop: ${workshopId}`);
  if (dryRun) console.log("dry-run: no writes");

  const unitParams = workshopId ? [workshopId] : [];
  const unitScope = workshopId ? " and u.workshop_id = $1" : "";

  const units = await client.query(
    `select
       u.id,
       u.workshop_id,
       u.liquidation_id,
       u.kind,
       u.label,
       u.amount_cents,
       u.labor_entry_id,
       coalesce(
         l.confirmed_by,
         l.created_by,
         (
           select wm.user_id
           from workshop_members wm
           where wm.workshop_id = u.workshop_id
             and wm.role = 'owner'
           order by wm.created_at asc
           limit 1
         )
       ) as created_by
     from liquidatable_units u
     join liquidations l on l.id = u.liquidation_id
     where u.status = 'liquidated'
       and u.liquidation_id is not null
       and u.kind in ('labor', 'part_markup', 'part_delivery', 'part_base')
       and u.amount_cents > 0${unitScope}`,
    unitParams,
  );
  console.log(`liquidated units eligible: ${units.rowCount}`);

  if (dryRun) {
    for (const unit of units.rows.slice(0, 20)) {
      console.log(
        `  unit=${unit.id} workshop=${unit.workshop_id} kind=${unit.kind} amount_cents=${unit.amount_cents}`,
      );
    }
    if (units.rowCount > 20) {
      console.log(`  … ${units.rowCount - 20} more`);
    }
    return;
  }

  await client.query("begin");

  await healOweSchema();

  if (!(await enumHasLabel("payable_owe_kind", "part_base"))) {
    fail('enum payable_owe_kind is still missing "part_base" after heal.');
  }
  if (!(await enumHasLabel("payable_owe_status", "shop"))) {
    fail('enum payable_owe_status is still missing "shop" after heal.');
  }

  let inserted = 0;
  let skipped = 0;

  for (const unit of units.rows) {
    if (!unit.created_by) {
      console.error(
        `backfill-owe: skip unit ${unit.id} — no created_by / workshop owner`,
      );
      skipped += 1;
      continue;
    }

    if (unit.kind === "part_base") {
      const result = await insertOweLine({
        workshop_id: unit.workshop_id,
        created_by: unit.created_by,
        liquidatable_unit_id: unit.id,
        liquidation_id: unit.liquidation_id,
        labor_assignment_id: null,
        kind: "part_base",
        label: unit.label,
        amount_cents: Number(unit.amount_cents),
        status: "shop",
        assignee_kind: null,
        member_user_id: null,
        provider_id: null,
        worker_name_snapshot: null,
      });
      if (result.inserted) inserted += 1;
      else skipped += 1;
      continue;
    }

    if (unit.kind === "part_markup" || unit.kind === "part_delivery") {
      const result = await insertOweLine({
        workshop_id: unit.workshop_id,
        created_by: unit.created_by,
        liquidatable_unit_id: unit.id,
        liquidation_id: unit.liquidation_id,
        labor_assignment_id: null,
        kind: unit.kind,
        label: unit.label,
        amount_cents: Number(unit.amount_cents),
        status: "free",
        assignee_kind: null,
        member_user_id: null,
        provider_id: null,
        worker_name_snapshot: null,
      });
      if (result.inserted) inserted += 1;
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

    if (assignments.rowCount === 0) {
      skipped += 1;
      continue;
    }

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

      const result = await insertOweLine({
        workshop_id: unit.workshop_id,
        created_by: unit.created_by,
        liquidatable_unit_id: unit.id,
        liquidation_id: unit.liquidation_id,
        labor_assignment_id: assignment.id,
        kind: "labor",
        label,
        amount_cents: amount,
        status: assigned ? "assigned" : "free",
        assignee_kind: assigned ? "member" : null,
        member_user_id: assigned ? memberUserId : null,
        provider_id: null,
        worker_name_snapshot: assigned ? null : workerName || null,
      });
      if (result.inserted) inserted += 1;
      else skipped += 1;
    }
  }

  await client.query("commit");

  console.log(`inserted owe lines: ${inserted}`);
  console.log(`skipped (existing or empty): ${skipped}`);

  const after = await client.query(
    `select count(*)::int as n from payable_owe_lines`,
  );
  console.log(`payable_owe_lines total: ${after.rows[0].n}`);
  await printReview();
}

main()
  .catch(async (err) => {
    console.error(err);
    try {
      await client.query("rollback");
    } catch {
      /* ignore */
    }
    process.exit(1);
  })
  .finally(async () => {
    await client.end().catch(() => {});
  });
