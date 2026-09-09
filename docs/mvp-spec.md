# Baynote MVP spec

Living product and engineering spec. Decisions from the grilling session are locked here. If code and this document disagree, update this document in the same change.

**Baynote** is a lightweight workshop maintenance logger for independent mechanics. It should feel like a practical digital notebook, not an accounting suite or enterprise garage platform.

The first real user is a mechanic in Venezuela. The repo is also a portfolio piece and may become a paid product later.

## Locked decisions

| Topic | Decision |
|---|---|
| Users | Mechanic only. No vehicle-owner portal, invites, or share links. |
| Auth | Email + password. No magic links. |
| Tenancy | One login = one workshop. No staff accounts or roles. |
| Customer contact | Name required. At least one of phone **or** email (or both). |
| Archive | Archive only. No hard-delete of customers, vehicles, or completed records. Draft records may be discarded. Archiving a customer cascade-archives that customer’s currently **active** vehicles and sets `vehicles.archived_via_customer = true` on those rows. Restoring the customer restores **only** vehicles with that flag (then clears it). Vehicles the mechanic archived individually stay archived and keep `archived_via_customer = false`. |
| Vehicle transfer | Out of MVP. |
| Search | Out of MVP. |
| In-app contact | Out of MVP. Mechanic messages customers themselves. |
| Parts markup | Global percentage in Settings, applied to every part line. |
| Discount / tax / VAT | Out of MVP. Total = parts (after markup) + labor. |
| Technician field | Out of MVP. |
| Currency | USD only. Store as integer cents. |
| Distance | Kilometers only. Integer, never negative. |
| Dates | Date-only. Display `DD/MM/YYYY`. |
| UI language | Spanish (Venezuela) for all mechanic-facing copy. No language switcher. English UI is post-MVP. |
| Dark mode | Out of MVP. |
| Package manager | npm. |
| Backend | Real Supabase (Auth, Postgres, Storage, RLS). No mock auth. |
| Schema migrations | Change `db/schema.ts`, then `npm run db:generate`. Never hand-write SQL under `drizzle/` or edit `drizzle/meta/_journal.json` / snapshots. Apply with `npm run db:migrate`. RLS, triggers, and Storage stay in the dedicated RLS SQL (`supabase/rls.sql` / the matching Drizzle SQL), not in invented migration files. |

## Primary user

The mechanic needs to:

- Manage customers and their vehicles
- Record work, including drafts
- Track parts and labor as separate costs
- Document jobs with photos
- See a vehicle’s service history
- Know when the next service is due (date or km)

Customer-facing notes may still be stored as “what I would show the owner later.” Nobody outside the mechanic’s account can log in.

## Out of scope (MVP)

- Online payments
- Accounting / tax reporting
- Inventory and suppliers
- Appointment scheduling
- SMS / email automation
- Customer approval workflows
- Public marketplace
- Native mobile apps
- PWA / offline mode
- Multi-location workshops
- Staff permissions
- Automatic vehicle data imports
- Magic-link auth
- Vehicle transfers between customers
- Global or list search
- In-app call / email buttons
- Owner portal
- Multiple currencies or unit systems
- Discount and tax lines
- Audit log of edits
- Hard delete of historical records
- English UI or a language switcher

## Information architecture

```text
Customer
└── Vehicles
    └── Maintenance records
        ├── Parts
        ├── Labor entries
        └── Photos
```

A vehicle may also have one optional cover photo (not a maintenance photo).

### Navigation

```text
Inicio
Clientes
Vehículos
Agregar trabajo
Ajustes
```

(`Inicio` is the dashboard and ships last.)

## Language and copy

Every mechanic-facing string is Spanish. Code, GitHub issues, and this spec stay in English so the portfolio repo is readable.

- `<html lang="es">`
- Address the user as **tú**, not vos and not usted-in-every-sentence
- No i18n framework and no English message catalog in MVP. A single Spanish copy module is fine so strings are not hardcoded in twenty files.
- Auth emails that Supabase sends may stay in English unless the project’s email templates are customized; customize them to Spanish if it is low-effort

Use these labels unless a screen needs shorter type:

| Concept | UI copy |
|---|---|
| Dashboard | Inicio |
| Customers | Clientes |
| Vehicle | Vehículo |
| Add maintenance record | Agregar trabajo |
| Settings | Ajustes |
| Workshop | Taller |
| Registration / plate | Placa |
| Odometer | Kilometraje |
| Parts | Repuestos |
| Labor | Mano de obra |
| Parts markup | Recargo de repuestos |
| Hourly labor rate | Tarifa por hora |
| Next service | Próximo servicio |
| Archive | Archivar |
| Draft | Borrador |
| In progress | En curso |
| Completed | Completado |
| Cancelled | Cancelado |
| Before / during / after / general | Antes / Durante / Después / General |
| Sign in / sign up / sign out | Iniciar sesión / Crear cuenta / Cerrar sesión |

## Locale and money

- Currency symbol `$`, ISO `USD`.
- Store money as integer minor units: `$24.50` → `2450`.
- Never use JavaScript floating-point for money.
- Mileage / odometer is **km**.
- Date fields are calendar dates, not timestamps. No time-of-day on jobs.

### Parts markup

Settings stores markup as **integer basis points** (1% = 100 bps). UI shows a percent.

```text
line_cents = round_half_up(quantity × unit_cost_cents × (10_000 + markup_bps) / 10_000)
```

`unit_cost_cents` is the pre-markup part price. Markup from Settings is applied when computing the customer-facing line total.

### Labor

```text
line_cents = round_half_up(duration_minutes × hourly_rate_cents / 60)
```

There is no technician field. Hourly rate defaults from Settings and can be overridden on the line.

### Record total

```text
parts_subtotal = sum(part line_cents)
labor_subtotal = sum(labor line_cents)
total          = parts_subtotal + labor_subtotal
```

No discount. No tax. Totals are always derived, not stored, for MVP.

Only **completed** records count toward customer spend, vehicle total cost, and dashboard “this month’s work.”

## Upcoming service

Next service lives on the maintenance record (`next_service_date`, `next_service_km`).

A vehicle’s upcoming service is taken from the **latest completed** record that has a next-service date and/or km.

Due if **either**:

- `next_service_date` is on or before today + 30 days, or
- `next_service_km` is set and `vehicle.current_km >= next_service_km - 500`

Whichever comes first. We do not predict km gain between jobs.

### Updating vehicle km

Completing a record updates `vehicle.current_km` **only if** the record km is **greater than or equal to** the current vehicle km. If the typed km is lower, keep the vehicle km and show a validation warning. We only “know” km when another job is recorded.

## Status rules

Record statuses: `draft` | `in_progress` | `completed` | `cancelled`.

Default for a new record: `draft`.

| Status | On timeline | In money totals | Photos |
|---|---|---|---|
| Draft | Yes | No | Add / remove |
| In progress | Yes | No | Add / remove |
| Completed | Yes | Yes | Locked |
| Cancelled | Yes | No | Locked |

Records stay editable after completion (title, notes, parts, labor, status, next service). Status may move backward. No audit log.

To change photos on a completed job, move the status back to `draft` or `in_progress`.

Draft records may be discarded (deleted), including their photos in Storage. Completed, cancelled, in-progress, customers, and vehicles are archived or kept — not hard-deleted.

### Customer and vehicle archive

- Customer and vehicle status: `active` | `archived`. Default lists show `active` only; a **Ver archivados** toggle reveals archived rows.
- Archiving a **customer** sets that customer to `archived`, and for every **active** vehicle on that customer sets `status = archived` and `archived_via_customer = true`. Vehicles already archived (individually) are left untouched.
- Restoring a **customer** sets the customer to `active`, and restores only vehicles where `archived_via_customer = true` (status → `active`, flag → `false`). Individually archived vehicles stay archived.
- Archiving or restoring a **vehicle** alone never changes the customer. Individual vehicle archive always leaves `archived_via_customer = false`.
- `vehicles.archived_via_customer` exists so restore does not resurrect cars the mechanic already hid on purpose.

## Photos

Allowed types: `jpeg`, `png`, `webp`, `heic` (iPhone). Convert HEIC to JPEG on the client.

- Compress on the client before upload (max edge 2000px, target ≤ 2MB).
- Photo kinds: `before` | `during` | `after` | `general`. UI emphasizes before/after.
- Optional caption.
- Preview before save.
- Max 20 photos per maintenance record.
- Max 1 cover photo per vehicle (replaceable, removable).

Storage layout:

```text
/{user_id}/vehicles/{vehicle_id}/cover
/{user_id}/vehicles/{vehicle_id}/records/{record_id}/{before|during|after|general}/
```

## Validation

- Customer: name required; at least one of email or phone required.
- Vehicle: make, model, year (1950–current year + 1), current km required. Registration and VIN optional; unique **per user** when present.
- Maintenance: vehicle, title, date, description, km required. Parts, labor, photos, next service optional. A notes-only job is valid.
- Part: name required; quantity > 0; unit cost ≥ 0. Part number and brand optional.
- Labor: description required; duration > 0; hourly rate ≥ 0.
- Uploaded files must be valid images after HEIC conversion.

### Enums (closed lists)

- Customer / vehicle status: `active` | `archived`
- Record status: `draft` | `in_progress` | `completed` | `cancelled`
- Photo type: `before` | `during` | `after` | `general`
- Preferred contact: `phone` | `email` | `either`
- Fuel type: `gasoline` | `diesel` | `hybrid` | `electric` | `other`
- Transmission: `manual` | `automatic` | `other`

## Settings

- Workshop name
- Parts markup (%)
- Default labor rate ($ / hour)
- Change password (Supabase `updateUser`)

No currency or unit switcher.

## Data model

```text
User (auth.users)
└── Profile
    ├── workshop_name
    ├── parts_markup_bps
    ├── default_labor_rate_cents
    └── Customers
          └── Vehicles
                ├── cover photo path
                └── Maintenance records
                      ├── Parts
                      ├── Labor entries
                      └── Photos
```

Suggested columns match the original draft, with these MVP changes:

- `Customer.address` optional
- `Vehicle.mileage` → `current_km` (integer km)
- `Vehicle.nickname` optional
- `Vehicle.archived_via_customer` boolean (default false) for cascade restore
- `MaintenanceRecord.mileage` → `km`
- `MaintenanceRecord.next_service_mileage` → `next_service_km`
- `LaborEntry.technician` removed
- `LaborEntry.duration_minutes` + `hourly_rate_cents`
- `Part.unit_cost_cents` (pre-markup)
- `Profile` holds Settings
- `Vehicle.cover_image_path` optional
- Every tenant-owned row is scoped to the authenticated user (directly or through the parent chain)

Column and table changes ship as Drizzle-generated migrations. The workflow is: update `db/schema.ts` → `npm run db:generate` → commit the generated SQL and `drizzle/meta` snapshot together → `npm run db:migrate` against Supabase. Hand-authored files under `drizzle/` (including a journal entry without a matching snapshot) break `drizzle-kit migrate`. Do not use `db:push` against a shared Supabase project once migration files exist.

## Security

A user may only read or write their own workshop’s records. Enforce this with **Supabase Row Level Security**, not only application filters.

CRUD must not use the service-role key. Service role is for migrations and admin tasks only.

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- PostgreSQL via Supabase
- Drizzle ORM
- Supabase Auth + Storage + RLS
- React Hook Form + Zod (client and server)
- Vitest (money, markup, due logic, schemas)
- Playwright (critical flows)
- Vercel
- npm

Mutations: server actions. Light rustic theme: warm off-white, olive / brown / charcoal, display font on headings, mono on km and part numbers.

## Build order

1. **Foundation** — app, Supabase, schema, auth, shell, settings
2. **Customers & vehicles** — top priority vertical slice
3. **Imagery** — vehicle photo + record photos (needs a basic record)
4. **Work history & pricing** — timeline, parts, labor, totals, upcoming km/date
5. **Dashboard & polish** — last

## Deployment notes

- Public repo is fine for Vercel.
- Env vars and Auth redirect / Storage CORS checklist: [`docs/deploy.md`](./deploy.md).
- Custom domain (`baynote.juanalvarez.dev`) is optional until DNS exists; Vercel URL is enough for MVP.
