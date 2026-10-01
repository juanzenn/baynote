# Deploy on Vercel

Baynote is a Next.js App Router app. Host on Vercel; keep Auth, Postgres, and Storage on Supabase. Custom domain (`baynote.juanalvarez.dev`) can wait — the `*.vercel.app` URL is enough for MVP.

## 1. Create the Vercel project

1. [Vercel](https://vercel.com) → **Add New…** → **Project** → import `juanzenn/baynote` (this repo).
2. Framework preset: **Next.js**. Root directory: repo root. Package manager: **npm**.
3. Build command: `npm run build` (default). Output: Next defaults.
4. Deploy once env vars are set (next section). Production branch: `main`.

You do not need `DATABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` on Vercel for the running app — those are for local schema push / seed / admin only. The production app uses the anon key + user JWT + RLS.

## 2. Environment variables (Production + Preview)

In Vercel → Project → **Settings → Environment Variables**, set:

| Variable | Required on Vercel? | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | Same as local |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Omit unless you add admin scripts in CI |
| `DATABASE_URL` | No | Schema push runs from a machine with this set, not from the Vercel runtime |

Redeploy after changing env vars.

## 3. Supabase Auth redirect URLs

In Supabase → **Authentication → URL configuration**:

- **Site URL**: your production origin, e.g. `https://baynote.vercel.app` (or the custom domain later).
- **Redirect URLs** allowlist:
  - `https://baynote.vercel.app/**`
  - `https://*.vercel.app/**` (Preview deployments)
  - `http://localhost:3000/**` (local)

Password auth uses cookie sessions via `@supabase/ssr`; keep these origins aligned so sign-in and email links (if confirm is on) land on the right host.

Password recovery uses `resetPasswordForEmail` with `redirectTo` → `/auth/callback?next=/nueva-contrasena`. Allowlist that callback (and `/auth/confirm` if you customize the recovery email template to use `token_hash`).

## 4. Storage (private bucket + signed URLs)

Bucket `workshop-media` is **private**. The app displays covers and job photos with **signed URLs**, not public object URLs.

After deploy:

1. Confirm schema is applied against the production Supabase project:

   ```bash
   npm run db:push
   npm run db:backfill-caja
   npm run db:backfill-caja-exclude-part-base
   npm run db:backfill-owe
   ```

   (`db:push` applies tables + RLS from `db/schema.ts` and extras from `db/extras.sql` — extras also heal owe-line enums `part_base`/`shop` and checks. `db:backfill-caja` credits Caja for already-`completed` liquidaciones excluding `part_base` — safe to re-run. `db:backfill-caja-exclude-part-base` rewrites existing full-total credits to drop `part_base` — safe to re-run. `db:backfill-owe` creates payable/shop lines for already-liquidated units — safe to re-run; it self-heals stale `payable_owe_lines_kind_shape` / `status_assignee` when drizzle left the pre-`part_base` checks, then prints a kind/status + Caja credit review.)

   For older labor-assignment schema work that still needs a pre-push migrate:

   ```bash
   npm run db:migrate-labor-assignments
   npm run db:push
   ```

   Do **not** push `labor_entry_id NOT NULL` before the migrate script clones existing job-level assignments onto each labor line.
2. Supabase → **Storage → Configuration / CORS**: allow your Vercel origins (`https://baynote.vercel.app`, preview `https://*-*.vercel.app`, and `http://localhost:3000`) for browser uploads from the client image pipeline.
3. Smoke-test: upload a vehicle cover and open it on the vehicle detail page. Broken CORS or missing policies show as upload/display errors, not silent saves.

## 5. Post-deploy checklist

- [ ] Open the Vercel URL → **Iniciar sesión** / **Crear cuenta** works
- [ ] Create a customer and vehicle; add a job photo
- [ ] Sign out / sign in still lands on **Inicio**
- [ ] Optional: run seed against a **demo** account only (`docs/seed.md`)

## Custom domain (later)

When DNS for `baynote.juanalvarez.dev` exists: Vercel → Domains → add it, then update Supabase Site URL + redirect allowlist to that origin. No app code change required.
