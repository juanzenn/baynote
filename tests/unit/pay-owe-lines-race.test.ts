import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

import { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const CONTAINER = "baynote-pay-owe-race";
const workshopId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const managerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const memberId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const adminId = "99999999-9999-4999-8999-999999999999";
const memberMethodId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ownerMethodId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const providerId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const providerMethodId = "11111111-1111-4111-8111-111111111111";
const lineA = "22222222-2222-4222-8222-222222222222";
const lineB = "33333333-3333-4333-8333-333333333333";
const missingDestinationId = "12121212-1212-4212-8212-121212121212";

function payOweSql(): string {
  const source = readFileSync(resolve(process.cwd(), "db/extras.sql"), "utf8");
  const start = source.indexOf("-- pay_owe_lines:start");
  const end = source.indexOf("-- pay_owe_lines:end");
  if (start < 0 || end <= start) {
    throw new Error("pay_owe_lines markers missing in db/extras.sql");
  }
  return source.slice(start, end);
}

function docker(args: string[]) {
  const result = spawnSync("docker", args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      result.stderr || result.stdout || `docker ${args[0]} failed`,
    );
  }
  return result.stdout.trim();
}

const dockerOk =
  spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0;

describe("pay_owe_lines sql", () => {
  it("locks rows in one function and is not granted to anon", () => {
    const sql = payOweSql();
    expect(sql.toLowerCase()).toContain("for update");
    expect(sql.toLowerCase()).toContain("security definer");
    expect(sql).toContain(
      "revoke all on function public.pay_owe_lines(text, uuid[], uuid, uuid, text) from public",
    );
    expect(sql).toContain(
      "grant execute on function public.pay_owe_lines(text, uuid[], uuid, uuid, text) to authenticated",
    );
    expect(sql).not.toContain("pay_owe_lines(text, uuid[], uuid, uuid, text) to anon");
  });
});

describe.skipIf(!dockerOk)("pay_owe_lines race", () => {
  let url = "";
  let admin: Client;
  let started = false;

  beforeAll(async () => {
    docker(["rm", "-f", CONTAINER]);
    docker([
      "run",
      "-d",
      "--rm",
      "--name",
      CONTAINER,
      "-e",
      "POSTGRES_HOST_AUTH_METHOD=trust",
      "-e",
      "POSTGRES_PASSWORD=postgres",
      "-p",
      "127.0.0.1::5432",
      "postgres:16-alpine",
    ]);
    started = true;
    const port = docker(["port", CONTAINER, "5432"]).split(":").at(-1);
    if (!port) {
      throw new Error("postgres port missing");
    }
    url = `postgres://postgres@127.0.0.1:${port}/postgres`;
    await waitForPostgres(url);

    admin = new Client({ connectionString: url });
    await admin.connect();
    await admin.query(fixtureSql());
    await admin.query(payOweSql());
  }, 120_000);

  beforeEach(async () => {
    await admin.query(
      `truncate payable_owe_lines, caja_movements, workshop_members,
              workshop_payment_methods, member_payment_methods,
              service_providers, provider_payment_methods`,
    );
    await admin.query(
      `insert into workshop_members (workshop_id, user_id, role) values
         ($1, $2, 'owner'),
         ($1, $3, 'member'),
         ($1, $4, 'administrator')`,
      [workshopId, managerId, memberId, adminId],
    );
    await admin.query(
      `insert into workshop_payment_methods (id, workshop_id, kind, enabled)
       values ($1, $2, 'pago_movil', true)`,
      [ownerMethodId, workshopId],
    );
    await admin.query(
      `insert into member_payment_methods (id, workshop_id, member_user_id, kind, enabled)
       values ($1, $2, $3, 'transferencia', true)`,
      [memberMethodId, workshopId, memberId],
    );
    await admin.query(
      `insert into service_providers (id, workshop_id) values ($1, $2)`,
      [providerId, workshopId],
    );
    await admin.query(
      `insert into provider_payment_methods (id, workshop_id, provider_id, kind, enabled)
       values ($1, $2, $3, 'efectivo', true)`,
      [providerMethodId, workshopId, providerId],
    );
  });

  afterAll(async () => {
    await admin?.end().catch(() => {});
    if (started) {
      spawnSync("docker", ["rm", "-f", CONTAINER]);
    }
  });

  it("overlapping nómina pays create one debit", async () => {
    await insertLine({
      id: lineA,
      amount: 1000,
      status: "assigned",
      assignee: "member",
      memberUserId: memberId,
    });
    await insertLine({
      id: lineB,
      amount: 2500,
      status: "assigned",
      assignee: "member",
      memberUserId: memberId,
    });

    const results = await overlappingPays(
      managerId,
      "nomina_payout",
      [lineA, lineB],
      memberId,
      memberMethodId,
    );
    expectOneWinner(results, "wrong_status");

    const movements = await admin.query(
      `select count(*)::int as n, coalesce(sum(amount_cents), 0)::int as total,
              min(kind::text) as kind
       from caja_movements`,
    );
    expect(Number(movements.rows[0].n)).toBe(1);
    expect(Number(movements.rows[0].total)).toBe(3500);
    expect(movements.rows[0].kind).toBe("nomina_payout");

    const lines = await admin.query(
      `select status::text, member_user_id, caja_movement_id
       from payable_owe_lines order by id`,
    );
    expect(lines.rows).toHaveLength(2);
    const movementId = lines.rows[0].caja_movement_id as string;
    for (const row of lines.rows) {
      expect(row.status).toBe("paid");
      expect(row.member_user_id).toBe(memberId);
      expect(row.caja_movement_id).toBe(movementId);
    }
  }, 30_000);

  it("overlapping proveedor pays create one debit", async () => {
    await insertLine({ id: lineA, amount: 4000, status: "free" });
    await insertLine({
      id: lineB,
      amount: 1500,
      status: "assigned",
      assignee: "provider",
      providerId,
    });

    const results = await overlappingPays(
      adminId,
      "proveedor_payout",
      [lineA, lineB],
      providerId,
      providerMethodId,
    );
    expectOneWinner(results, "wrong_status");

    const movements = await admin.query(
      `select count(*)::int as n, coalesce(sum(amount_cents), 0)::int as total,
              min(kind::text) as kind
       from caja_movements`,
    );
    expect(Number(movements.rows[0].n)).toBe(1);
    expect(Number(movements.rows[0].total)).toBe(5500);
    expect(movements.rows[0].kind).toBe("proveedor_payout");

    const lines = await admin.query(
      `select status::text, assignee_kind::text, provider_id, member_user_id, caja_movement_id
       from payable_owe_lines`,
    );
    const movementId = lines.rows[0].caja_movement_id as string;
    for (const row of lines.rows) {
      expect(row.status).toBe("paid");
      expect(row.assignee_kind).toBe("provider");
      expect(row.provider_id).toBe(providerId);
      expect(row.member_user_id).toBeNull();
      expect(row.caja_movement_id).toBe(movementId);
    }
  }, 30_000);

  it("a bad destination leaves no debit and the line unpaid", async () => {
    await insertLine({
      id: lineA,
      amount: 800,
      status: "assigned",
      assignee: "member",
      memberUserId: memberId,
    });

    await expect(
      payOnce(
        managerId,
        "nomina_payout",
        [lineA],
        memberId,
        missingDestinationId,
      ),
    ).rejects.toThrow(/destination/);

    const movements = await admin.query(
      `select count(*)::int as n from caja_movements`,
    );
    expect(Number(movements.rows[0].n)).toBe(0);
    const line = await admin.query(
      `select status::text, caja_movement_id from payable_owe_lines where id = $1`,
      [lineA],
    );
    expect(line.rows[0].status).toBe("assigned");
    expect(line.rows[0].caja_movement_id).toBeNull();
  });

  it("rejects a member and pays the owner from the workshop account", async () => {
    await expect(
      payOnce(memberId, "nomina_payout", [lineA], memberId, memberMethodId),
    ).rejects.toThrow(/forbidden/);

    await insertLine({
      id: lineA,
      amount: 900,
      status: "assigned",
      assignee: "member",
      memberUserId: managerId,
    });
    const movementId = await payOnce(
      managerId,
      "nomina_payout",
      [lineA],
      managerId,
      ownerMethodId,
    );
    const line = await admin.query(
      `select status::text, payment_destination_source::text, payment_destination_id, caja_movement_id
       from payable_owe_lines where id = $1`,
      [lineA],
    );
    expect(line.rows[0].status).toBe("paid");
    expect(line.rows[0].payment_destination_source).toBe("workshop_method");
    expect(line.rows[0].payment_destination_id).toBe(ownerMethodId);
    expect(line.rows[0].caja_movement_id).toBe(movementId);
    const movements = await admin.query(
      `select count(*)::int as n from caja_movements`,
    );
    expect(Number(movements.rows[0].n)).toBe(1);
  });

  async function insertLine(row: {
    id: string;
    amount: number;
    status: "free" | "assigned";
    assignee?: "member" | "provider";
    memberUserId?: string;
    providerId?: string;
  }) {
    await admin.query(
      `insert into payable_owe_lines (
         id, workshop_id, amount_cents, status, assignee_kind, member_user_id, provider_id
       ) values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        row.id,
        workshopId,
        row.amount,
        row.status,
        row.assignee ?? null,
        row.memberUserId ?? null,
        row.providerId ?? null,
      ],
    );
  }

  async function payOnce(
    userId: string,
    kind: string,
    lineIds: string[],
    payeeId: string,
    destinationId: string,
  ) {
    const client = new Client({ connectionString: url });
    await client.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [
        userId,
      ]);
      const result = await client.query(
        `select public.pay_owe_lines($1, $2::uuid[], $3, $4, $5) as id`,
        [kind, lineIds, payeeId, destinationId, "Nota"],
      );
      await client.query("commit");
      return result.rows[0].id as string;
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    } finally {
      await client.end();
    }
  }

  async function overlappingPays(
    userId: string,
    kind: string,
    lineIds: string[],
    payeeId: string,
    destinationId: string,
  ) {
    const holder = new Client({ connectionString: url });
    await holder.connect();
    const pending: Promise<string>[] = [];
    try {
      await holder.query("begin");
      await holder.query(
        `select id from payable_owe_lines
         where id = any($1::uuid[])
         order by id
         for update`,
        [lineIds],
      );
      pending.push(
        payOnce(userId, kind, lineIds, payeeId, destinationId),
        payOnce(userId, kind, lineIds, payeeId, destinationId),
      );
      await waitForLockWaiters(2);
      await holder.query("commit");
    } catch (error) {
      await holder.query("rollback").catch(() => {});
      await Promise.allSettled(pending);
      throw error;
    } finally {
      await holder.end();
    }
    return Promise.allSettled(pending);
  }

  async function waitForLockWaiters(count: number) {
    const startedAt = Date.now();
    let last = "";
    while (Date.now() - startedAt < 10_000) {
      const res = await admin.query(
        `select state, wait_event_type, left(query, 160) as query
         from pg_stat_activity
         where query ilike '%pay_owe_lines%'
           and pid <> pg_backend_pid()`,
      );
      last = JSON.stringify(res.rows);
      const waiting = res.rows.filter((row) => row.wait_event_type === "Lock");
      if (waiting.length >= count) {
        return;
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 40));
    }
    throw new Error(`timed out waiting for ${count} lock waiters: ${last}`);
  }
});

function expectOneWinner(
  results: PromiseSettledResult<string>[],
  code: string,
) {
  const ok = results.filter((result) => result.status === "fulfilled");
  const bad = results.filter((result) => result.status === "rejected");
  expect(ok).toHaveLength(1);
  expect(bad).toHaveLength(1);
  const reason = (bad[0] as PromiseRejectedResult).reason as { message?: string };
  expect(reason.message ?? String(bad[0])).toContain(code);
}

async function waitForPostgres(connectionString: string) {
  const startedAt = Date.now();
  let last = "not started";
  while (Date.now() - startedAt < 60_000) {
    const client = new Client({ connectionString });
    try {
      await client.connect();
      await client.query("select 1");
      await client.end();
      return;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      await client.end().catch(() => {});
      await new Promise((resolveWait) => setTimeout(resolveWait, 200));
    }
  }
  throw new Error(`postgres did not start: ${last}`);
}

function fixtureSql() {
  return `
    create schema if not exists auth;
    create or replace function auth.uid()
    returns uuid
    language sql
    stable
    as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;

    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then
        create role authenticated nologin;
      end if;
    end $$;

    create type public.payment_method_kind as enum (
      'pago_movil', 'transferencia', 'zelle', 'binance', 'efectivo'
    );
    create type public.caja_movement_direction as enum ('credit', 'debit');
    create type public.caja_movement_kind as enum (
      'liquidation_credit', 'nomina_payout', 'proveedor_payout', 'utilidad_retiro'
    );
    create type public.payable_owe_destination_source as enum (
      'workshop_method', 'member_method', 'provider_method'
    );
    create type public.payable_owe_assignee_kind as enum ('member', 'provider');
    create type public.payable_owe_status as enum ('free', 'assigned', 'paid', 'shop');

    create table public.workshop_members (
      workshop_id uuid not null,
      user_id uuid not null,
      role text not null
    );
    create table public.workshop_payment_methods (
      id uuid primary key,
      workshop_id uuid not null,
      kind public.payment_method_kind not null,
      enabled boolean not null
    );
    create table public.member_payment_methods (
      id uuid primary key,
      workshop_id uuid not null,
      member_user_id uuid not null,
      kind public.payment_method_kind not null,
      enabled boolean not null
    );
    create table public.service_providers (
      id uuid primary key,
      workshop_id uuid not null
    );
    create table public.provider_payment_methods (
      id uuid primary key,
      workshop_id uuid not null,
      provider_id uuid not null,
      kind public.payment_method_kind not null,
      enabled boolean not null
    );
    create table public.caja_movements (
      id uuid primary key default gen_random_uuid(),
      workshop_id uuid not null,
      created_by uuid not null,
      direction public.caja_movement_direction not null,
      kind public.caja_movement_kind not null,
      amount_cents integer not null check (amount_cents > 0),
      liquidation_id uuid,
      notes text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create table public.payable_owe_lines (
      id uuid primary key,
      workshop_id uuid not null,
      amount_cents integer not null check (amount_cents > 0),
      status public.payable_owe_status not null,
      assignee_kind public.payable_owe_assignee_kind,
      member_user_id uuid,
      provider_id uuid,
      paid_at timestamptz,
      paid_by uuid,
      caja_movement_id uuid,
      payment_destination_source public.payable_owe_destination_source,
      payment_destination_id uuid,
      payment_destination_kind public.payment_method_kind,
      updated_at timestamptz not null default now(),
      check (
        (
          status = 'paid'
          and paid_at is not null
          and paid_by is not null
          and caja_movement_id is not null
          and payment_destination_source is not null
          and payment_destination_id is not null
          and payment_destination_kind is not null
        )
        or (
          status <> 'paid'
          and paid_at is null
          and paid_by is null
          and caja_movement_id is null
        )
      )
    );
  `;
}
