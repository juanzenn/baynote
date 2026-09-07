# Baynote MVP backlog

Source of truth for behavior: [`mvp-spec.md`](./mvp-spec.md).

These files are GitHub issue bodies. They are **not** open on GitHub until someone with `issues:write` runs:

```bash
python3 scripts/create-github-issues.py --dry-run
python3 scripts/create-github-issues.py
```

The cloud agent token cannot create issues on this repo (GitHub returns 403 for `POST /issues`). After this lands on `main`, run **Actions → Import MVP issues**, or the command above.

## Priority

1. **Customers & vehicles** — create a customer, add them a car
2. **Imagery** — vehicle photo + job photos (iPhone HEIC)
3. **Work history & pricing** — timeline, parts, labor, markup, upcoming km/date
4. **Dashboard & polish** — last

Foundation is a prerequisite, not a product milestone.

## Issues

### Foundation

| File | Title |
|---|---|
| [001](./issues/001-scaffold-nextjs.md) | Scaffold Next.js with TypeScript, Tailwind, shadcn/ui (npm) |
| [002](./issues/002-supabase-project.md) | Wire Supabase Auth, Postgres, Storage, and RLS |
| [003](./issues/003-drizzle-schema.md) | Drizzle schema and migrations for the MVP data model |
| [004](./issues/004-password-auth.md) | Sign up, sign in, and session-gated app (password) |
| [005](./issues/005-app-shell-theme.md) | App shell, navigation, and rustic workshop theme |
| [006](./issues/006-workshop-settings.md) | Settings — workshop name, parts markup, labor rate, password |
| [030](./issues/030-out-of-scope.md) | MVP out of scope — do not build these |

### M1 — Customers & vehicles

| File | Title |
|---|---|
| [007](./issues/007-create-edit-customer.md) | Create and edit a customer (phone or email required) |
| [008](./issues/008-archive-customer.md) | Archive a customer (no hard delete) |
| [009](./issues/009-customer-detail.md) | Customer detail page |
| [010](./issues/010-add-edit-vehicle.md) | Add and edit a vehicle on a customer |
| [011](./issues/011-archive-vehicle.md) | Archive a vehicle (no hard delete) |
| [012](./issues/012-vehicle-detail.md) | Vehicle detail page (central record) |

### M2 — Imagery

| File | Title |
|---|---|
| [013](./issues/013-client-image-pipeline.md) | Client image pipeline (HEIC, compress, validate) |
| [014](./issues/014-vehicle-cover-photo.md) | Add, replace, or remove a vehicle cover photo |
| [015](./issues/015-basic-maintenance-record.md) | Create and edit a basic maintenance record |
| [016](./issues/016-record-photos.md) | Upload before / during / after / general photos on a job |
| [017](./issues/017-photo-gallery-lock.md) | Photo gallery and lock photos on completed jobs |

### M3 — Work history & pricing

| File | Title |
|---|---|
| [018](./issues/018-vehicle-timeline.md) | Vehicle work-history timeline |
| [019](./issues/019-parts-line-items.md) | Add parts line items on a job |
| [020](./issues/020-labor-line-items.md) | Add labor line items on a job |
| [021](./issues/021-cost-summary.md) | Job cost summary (parts + labor, USD cents) |
| [022](./issues/022-upcoming-service.md) | Next service date/km and upcoming indicators |
| [023](./issues/023-km-on-complete.md) | Completing a job updates vehicle km if the new km is higher |
| [024](./issues/024-unit-tests.md) | Vitest — money, markup, upcoming due, and Zod schemas |

### M4 — Dashboard & polish

| File | Title |
|---|---|
| [025](./issues/025-dashboard.md) | Dashboard overview (ship last) |
| [026](./issues/026-empty-loading-responsive.md) | Empty, loading, and error states plus responsive pass |
| [027](./issues/027-seed-demo-data.md) | Seed / demo data for a believable workshop |
| [028](./issues/028-playwright-e2e.md) | Playwright coverage for the core mechanic flows |
| [029](./issues/029-vercel-deploy.md) | Vercel production deploy |
