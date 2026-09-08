---
title: Drizzle schema and migrations for the MVP data model
milestone: Foundation
labels: mvp, priority:p0, type:deps, area:foundation
---

## Why

Typed schema now keeps later features from inventing columns on the fly. UI can still ship in slices.

See `docs/mvp-spec.md` (Data model, Validation, Enums).

## User story

As a developer, I want an explicit relational model (customer → vehicles → records → parts/labor/photos) so Baynote stays a credible workshop notebook.

## Acceptance criteria

- [ ] `drizzle-orm`, `drizzle-kit`, and a Postgres driver installed (npm)
- [ ] Schema covers: `profiles`, `customers`, `vehicles`, `maintenance_records`, `parts`, `labor_entries`, `photos`
- [ ] `profiles.id` matches `auth.users.id`; Settings live on `profiles` (`workshop_name`, `parts_markup_bps`, `default_labor_rate_cents`)
- [ ] Money columns are integer cents; distance columns are integer km
- [ ] No `technician` column on labor
- [ ] `vehicles.cover_image_path` (nullable)
- [ ] Status / photo / fuel / transmission / preferred-contact enums as in the spec
- [ ] Registration and VIN unique **per user** when not null/empty
- [ ] `user_id` (or equivalent join) on every tenant table so RLS can be written
- [ ] Migrations generate and apply against Supabase Postgres (`npm run db:generate` then `npm run db:migrate`; no hand-written files under `drizzle/`)
- [ ] Timestamp `created_at` / `updated_at` where listed in the original draft

## Technical notes

Calculated totals are **not** stored. Derive at read time.

Schema SQL is generated: after changing `db/schema.ts`, run `npm run db:generate` and commit the kit output. Do not invent `drizzle/*.sql` files or journal rows by hand.

Suggested labor columns: `duration_minutes`, `hourly_rate_cents`.

Suggested part columns: `name`, `part_number`, `brand`, `quantity`, `unit_cost_cents`, `notes`.

## Out of scope

Seed data (later milestone). Search indexes for a search feature we are not building.
