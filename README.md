# Baynote

Workshop maintenance logger for independent mechanics. A digital notebook: customers, vehicles, jobs, parts vs labor, and before/after photos.

The product UI is **Spanish** (Venezuela). This repo’s docs stay in English.

MVP spec: [`docs/mvp-spec.md`](./docs/mvp-spec.md)  
Issue backlog: [`docs/backlog.md`](./docs/backlog.md)

## Stack

Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Supabase, Drizzle, React Hook Form, Zod, Vitest, Playwright. Package manager: **npm**.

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

## Status

Foundation (issues 001–006) is in this repo: app shell, password auth, Drizzle schema, Settings.

To publish the backlog as GitHub issues (needs `issues:write` on this repo):

```bash
python3 scripts/create-github-issues.py --dry-run
python3 scripts/create-github-issues.py
```

After this is on `main`, you can also run **Actions → Import MVP issues**.

## Supabase setup (required before auth works)

Create a project in the [Supabase dashboard](https://supabase.com/dashboard). You do not need to commit credentials.

### 1. Auth

Authentication → Providers → **Email**:

- Enable email + password
- **Disable magic links**
- For local development, turn **off** “Confirm email” so sign-up creates a session immediately (or keep it on and confirm from the inbox)
- Optional: customize the email templates to Spanish (`tú`)

Copy into `.env`:

| Variable                        | Where                                                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Project Settings → API → Project URL                                                                                                                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key                                                                                                                    |
| `SUPABASE_SERVICE_ROLE_KEY`     | Project Settings → API → `service_role` (server-only; **never** used for CRUD)                                                                                  |
| `DATABASE_URL`                  | Project Settings → Database → **Session pooler** URI (port **5432**, user `postgres.<project-ref>`). Not Transaction (`6543`). Direct `db.*:5432` is IPv6-only. |

CRUD always goes through the cookie-scoped Supabase client and the **anon** key plus the user JWT. Row Level Security is what keeps one mechanic from seeing another’s rows. The service role key is for migrations and admin tasks only.

### 2. Schema + RLS

From the repo, with `DATABASE_URL` set:

```bash
npm run db:migrate
```

Then run [`supabase/rls.sql`](./supabase/rls.sql) in the Supabase SQL editor. That file:

- Links `profiles.id` to `auth.users.id`
- Creates a `profiles` row on sign-up
- Enables RLS so `auth.uid()` can only touch its own rows
- Creates the private `workshop-media` bucket (vehicle covers and job photos)

If you prefer the SQL editor for everything, apply [`drizzle/0000_wealthy_violations.sql`](./drizzle/0000_wealthy_violations.sql) first, then [`supabase/rls.sql`](./supabase/rls.sql) (same contents as the second Drizzle migration).

### 3. Storage paths (for later photo issues)

```text
/{user_id}/vehicles/{vehicle_id}/cover
/{user_id}/vehicles/{vehicle_id}/records/{record_id}/{before|during|after|general}/
```

Bucket id: `workshop-media`. Policies allow an authenticated user to read/write only under their own `{user_id}` prefix.

## Demo seed (optional)

Portfolio / friend demos need more than empty tables. Seed **only** a dedicated demo login — never a live friend’s workshop.

1. Create the demo account in the app (**Crear cuenta**) or in Supabase Auth.
2. Run:

```bash
npm run db:seed -- --email=demo@example.com --confirm-demo-seed
```

Safety rails:

- Without `--confirm-demo-seed` the script exits immediately.
- It seeds **only** the user matching `--email`.
- If that user already has customers, it aborts unless you pass `--force` (force still does **not** delete existing rows).

The seed creates 2 customers, 3 vehicles, mixed job statuses, and one completed job with parts, labor, before/after photos, and next-service fields. Money is USD cents; distance is km.

Requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env`.

## Deploy (Vercel)

Production host is **Vercel** + the same Supabase project (or a dedicated prod project). Step-by-step: [`docs/deploy.md`](./docs/deploy.md).

Minimum on Vercel:

| Variable                        | Purpose                          |
| ------------------------------- | -------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase API URL                 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (RLS + user JWT) |

Do **not** put `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` on Vercel unless you have a deliberate admin/CI use. Migrations and seed stay on a trusted machine.

Also configure Supabase **Site URL** + **Redirect URLs** for the Vercel origin (and `localhost` for local), and Storage CORS so signed uploads/displays work from production. Custom domain can wait; `*.vercel.app` is enough for MVP.
