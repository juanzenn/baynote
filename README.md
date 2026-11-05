# Baynote

Workshop maintenance logger for independent mechanics. A digital notebook: customers, vehicles, jobs, parts vs labor, and before/after photos.

The product UI is **Spanish** (Venezuela). This repo’s docs stay in English.

Product work is tracked in [GitHub Issues](https://github.com/juanzenn/baynote/issues).

## Stack

Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Supabase, Drizzle, React Hook Form, Zod, Vitest, Playwright. Package manager: **npm**.

## Layout

| Path | Purpose |
| --- | --- |
| `src/` | App Router, components, lib (including Supabase clients) |
| `db/` | Drizzle schema (`schema.ts`) + Supabase extras SQL (`extras.sql`) |
| `tests/unit` | Vitest |
| `tests/e2e` | Playwright |
| `docs/` | Patterns, ADRs, deploy, seed, and e2e guides — see [`docs/README.md`](./docs/README.md) |
| `AGENTS.md` | Short agent entrypoint (points at docs) |
| `scripts/` | Demo seed |

## Docs

Start at [`docs/README.md`](./docs/README.md) for patterns, Architecture Decision Records, and ops guides. Agents: [`AGENTS.md`](./AGENTS.md).

## Run locally

```bash
npm install
cp .env.example .env
# fill in the Supabase values (see below)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Signed-out visitors land on **Iniciar sesión**. After sign-in you go to **Inicio**.

```bash
npm run test
npm run test:e2e
npm run typecheck
npm run lint
```

Playwright needs a Supabase-backed app (dedicated test project recommended). See [`docs/e2e.md`](./docs/e2e.md).

## Supabase setup (required before auth works)

Create a project in the [Supabase dashboard](https://supabase.com/dashboard). You do not need to commit credentials.

### 1. Auth

Authentication → Providers → **Email**:

- Enable email + password
- **Disable magic links**
- For local development, turn **off** “Confirm email” so sign-up creates a session immediately (or keep it on and confirm from the inbox)
- Optional: customize the email templates to Spanish (`tú`)
- Redirect allowlist must include your app origin (see [`docs/deploy.md`](./docs/deploy.md)). Password recovery emails land on `/auth/callback` then `/nueva-contrasena`.

Copy into `.env`:

| Variable                        | Where                                                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Project Settings → API → Project URL                                                                                                                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key                                                                                                                    |
| `SUPABASE_SERVICE_ROLE_KEY`     | Project Settings → API → `service_role` (server-only; **never** used for CRUD)                                                                                  |
| `DATABASE_URL`                  | Project Settings → Database → **Session pooler** URI (port **5432**, user `postgres.<project-ref>`). Not Transaction (`6543`). Direct `db.*:5432` is IPv6-only. |

CRUD always goes through the cookie-scoped Supabase client and the **anon** key plus the user JWT. Row Level Security is what keeps one mechanic from seeing another’s rows. The service role key is for seed and admin tasks only.

### 2. Schema + RLS

With `DATABASE_URL` set, push the Drizzle schema (tables, checks, RLS policies) and apply Supabase extras (auth triggers, grants, `workshop-media` bucket):

```bash
npm run db:push
```

Schema changes: edit [`db/schema.ts`](./db/schema.ts), then run `npm run db:push` again. Functions/triggers/storage that Drizzle cannot model live in [`db/extras.sql`](./db/extras.sql) and are re-applied by the same command.

**One-shot data backfills** are separate scripts under `scripts/`:

- Run **before** `db:push` when the new schema requires existing rows (for example `labor_assignments.labor_entry_id`):

```bash
npm run db:migrate-labor-assignments
npm run db:push
```

A naïve `db:push` that adds `NOT NULL labor_entry_id` without that backfill will fail or strand existing assignment rows.

- Run **after** `db:push` when the new table must be populated from existing rows (Caja credits for completed liquidaciones):

```bash
npm run db:push
npm run db:backfill-caja
```

### 3. Storage paths

```text
/{workshop_id}/vehicles/{vehicle_id}/cover
/{workshop_id}/vehicles/{vehicle_id}/condition/
/{workshop_id}/vehicles/{vehicle_id}/records/{record_id}/{before|during|after|general}/
```

Bucket id: `workshop-media`. Policies allow authenticated workshop members to read/write under their `{workshop_id}` prefix.


## Demo seed (optional)

Portfolio / friend demos need more than empty tables. Seed **only** a dedicated demo login — never a live friend’s workshop.

1. Create the demo account in the app (**Crear cuenta**) or in Supabase Auth.
2. Run:

```bash
npm run db:seed -- --email=demo@example.com --confirm-demo-seed
```

Safety rails:

- `npm run db:seed` alone does nothing useful — you must pass `--email` and `--confirm-demo-seed` yourself (they are not baked into the npm script).
- Without `--confirm-demo-seed` the script exits immediately.
- It seeds **only** the user matching `--email`.
- If that user already has customers, it aborts unless you pass `--force` (force still does **not** delete existing rows).
- Optional: set `ALLOW_SEED_PROJECT_REF` to your Supabase project ref so the script refuses any other `NEXT_PUBLIC_SUPABASE_URL`.

Money backfills (`db:backfill-caja`, `db:backfill-caja-exclude-part-base`, `db:backfill-owe`) also require an explicit `--confirm-*` (or `--dry-run` to print a plan without writing). Optional `--workshop=<uuid>` scopes them.

The seed creates 2 customers, 3 vehicles, mixed job statuses, and one completed job with parts, labor, before/after photos, and next-service fields. Money is USD cents; distance is km.

Requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env`. Details: [`docs/seed.md`](./docs/seed.md).

## Deploy (Vercel)

Production host is **Vercel** + the same Supabase project (or a dedicated prod project). Step-by-step: [`docs/deploy.md`](./docs/deploy.md).

Minimum on Vercel:

| Variable                        | Purpose                          |
| ------------------------------- | -------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase API URL                 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (RLS + user JWT) |

Do **not** put `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` on Vercel unless you have a deliberate admin/CI use. Schema push and seed stay on a trusted machine.

Also configure Supabase **Site URL** + **Redirect URLs** for the Vercel origin (and `localhost` for local), and Storage CORS so signed uploads/displays work from production.
