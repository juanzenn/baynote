#!/usr/bin/env node
/**
 * One-shot: move job-level labor_assignments onto each labor_entries row.
 *
 * Clones each assignment onto every labor line on the same job so dollar
 * totals stay the same (N% of each line ≡ N% of the job labor subtotal).
 *
 * Usage:
 *   node --env-file=.env scripts/migrate-labor-assignments-to-entries.mjs \
 *     --confirm-migrate-labor-assignments
 *
 * Requires DATABASE_URL (Session pooler, same as drizzle-kit).
 * Idempotent: safe to re-run after labor_entry_id is already NOT NULL.
 */

import pg from "pg";

function fail(message) {
  console.error(`migrate-labor-assignments: ${message}`);
  process.exit(1);
}

if (!process.argv.includes("--confirm-migrate-labor-assignments")) {
  fail(
    "Refusing to run. Pass --confirm-migrate-labor-assignments after reviewing existing rows.",
  );
}

const url = process.env.DATABASE_URL;
if (!url) {
  fail("DATABASE_URL is required.");
}

const client = new pg.Client({ connectionString: url });

async function columnExists(name) {
  const { rows } = await client.query(
    `select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'labor_assignments'
       and column_name = $1`,
    [name],
  );
  return rows.length > 0;
}

async function isNullable(name) {
  const { rows } = await client.query(
    `select is_nullable from information_schema.columns
     where table_schema = 'public'
       and table_name = 'labor_assignments'
       and column_name = $1`,
    [name],
  );
  return rows[0]?.is_nullable === "YES";
}

async function main() {
  await client.connect();

  const before = await client.query(
    `select count(*)::int as n from labor_assignments`,
  );
  console.log(`assignments before: ${before.rows[0].n}`);

  if (!(await columnExists("labor_entry_id"))) {
    console.log("adding labor_entry_id (nullable)…");
    await client.query(`
      alter table labor_assignments
        add column labor_entry_id uuid
    `);
    await client.query(`
      alter table labor_assignments
        add constraint labor_assignments_labor_entry_id_labor_entries_id_fk
        foreign key (labor_entry_id) references labor_entries(id)
        on delete cascade
    `);
    await client.query(`
      create index labor_assignments_labor_entry_id_idx
        on labor_assignments (labor_entry_id)
    `);
  }

  const nullCount = await client.query(
    `select count(*)::int as n from labor_assignments where labor_entry_id is null`,
  );

  if (nullCount.rows[0].n > 0) {
    console.log(`cloning ${nullCount.rows[0].n} job-level row(s) onto labor lines…`);
    const inserted = await client.query(`
      insert into labor_assignments (
        workshop_id,
        created_by,
        maintenance_record_id,
        labor_entry_id,
        labor_role_id,
        member_user_id,
        worker_name,
        share_bps,
        sort_order,
        created_at,
        updated_at
      )
      select
        la.workshop_id,
        la.created_by,
        la.maintenance_record_id,
        le.id,
        la.labor_role_id,
        la.member_user_id,
        la.worker_name,
        la.share_bps,
        la.sort_order,
        la.created_at,
        la.updated_at
      from labor_assignments la
      inner join labor_entries le
        on le.maintenance_record_id = la.maintenance_record_id
      where la.labor_entry_id is null
      returning id
    `);
    console.log(`inserted ${inserted.rowCount} cloned row(s)`);

    const deleted = await client.query(
      `delete from labor_assignments where labor_entry_id is null`,
    );
    console.log(`deleted ${deleted.rowCount} pre-clone row(s)`);
  } else {
    console.log("no null labor_entry_id rows — clone step skipped");
  }

  const remainingNull = await client.query(
    `select count(*)::int as n from labor_assignments where labor_entry_id is null`,
  );
  if (remainingNull.rows[0].n > 0) {
    fail(
      `${remainingNull.rows[0].n} assignment(s) still lack labor_entry_id (jobs with no labor lines?). Resolve before NOT NULL.`,
    );
  }

  if (await isNullable("labor_entry_id")) {
    console.log("setting labor_entry_id NOT NULL…");
    await client.query(`
      alter table labor_assignments
        alter column labor_entry_id set not null
    `);
  }

  const after = await client.query(
    `select count(*)::int as n from labor_assignments`,
  );
  console.log(`assignments after: ${after.rows[0].n}`);
  console.log("done");
}

main()
  .catch((err) => {
    fail(err instanceof Error ? err.message : String(err));
  })
  .finally(() => client.end());
