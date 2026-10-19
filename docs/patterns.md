# Baynote house patterns

Living guide for humans and agents. Product-load-bearing decisions live in [`adr/`](./adr/). Pattern audit from [#120](https://github.com/juanzenn/baynote/issues/120) is folded into this file (house style + Known debt).

## Product UI vs docs

- **UI copy:** Spanish (Venezuela), centralized in `src/lib/copy.ts`. Do not hardcode user-facing Spanish in components.
- **Repo docs / ADRs / comments aimed at contributors:** English.

## Tenancy and data access

- Domain data is scoped by **`workshop_id`**. Membership rows may use `user_id`.
- Mutations: server actions after `requireWorkshop()`, `requireWorkshopManager()` (owner or administrator), or `requireWorkshopOwner()` (`src/lib/workshop.ts`).
- Reads: RSC + `src/lib/*` loaders with explicit `.eq("workshop_id", …)` plus RLS.
- Prefer a shared workshop helper for loaders instead of repeating `createClient` → `getUser` → `lookupWorkshopId` (see Known debt).
- Access modes: **member session**, **manager action**, **owner action**, **public token** — see [ADR 0004](./adr/0004-data-access-architecture.md) and [ADR 0003](./adr/0003-public-job-share-and-client-quote.md).
- Roles are `owner` | `administrator` | `member` ([ADR 0005](./adr/0005-permission-matrix.md)). **Manager** (owner or administrator): Finanzas (except Utilidad) and job labor entry/assignment mutations. **Owner only:** workshop settings, labor roles catalog, Ajustes → Pagos edits, team/invites/role changes, Utilidad. Use `isManagerRole` / `isOwnerRole` for UI branches. On the job hub, members see only labor lines they are assigned to (no line money / assignment widget); cost card is parts subtotal + commission only.
- RLS lives in both `db/schema.ts` (Drizzle policies) and `db/extras.sql` (helpers, storage, RPC) — treat them as a paired surface. Service role (`createAdminClient`) is for seed/scripts only, not product CRUD.

## Money

- Integer **cents** and **bps**; parse/format via `src/lib/money.ts`; math in `src/lib/calculations/`.
- Customer-facing quote folds markup and delivery into item cost — [ADR 0002](./adr/0002-money-cents-and-markup.md).
- Prefer one display helper (e.g. `formatUsdCents`) from `src/lib/money.ts` instead of local `formatUsd` copies.

## Server actions vs loaders

- **Loaders read, actions write.**
- Actions: Zod `safeParse`, return `{ error }` or success payload / redirect — do not throw for expected validation failures.
- Loaders: throw unexpected DB errors into the nearest error boundary (`PageError` under `(app)`).
- Mutation UX: prefer **redirect** for full-page entity create/edit; **stay + toast + `router.push`** for in-page job line edits. When touching a form family, stay consistent within that family.

## Forms and navigation

- React Hook Form + Zod resolver + sonner toasts for in-page flows.
- Full-page forms for entity create/edit. Sheet is a product pattern for the mobile **Más** menu / section drawers (`app-shell` + `shell-nav`); do not invent Sheet for entity create/edit.
- **App shell:** `buildShellNav` returns leaf links plus named **sections** (manager **Finanzas** order: **Resumen** → **Caja** → **Liquidaciones** → **Proveedores** → **Utilidad** (owner only) → **Cuentas**; Caja hosts **Movimientos** + **Pago de nómina**; Proveedores hosts **Resumen** + **Pagar proveedores** where free lines assign+pay in one step; `part_base` is shop recovery only, not a payable — [ADR 0009](./adr/0009-caja-and-payable-lines.md); bills #140 still separate). Members get a **Resumen Financiero** leaf for self earnings (legacy `/nomina` redirects). **Desktop** keeps Finanzas as a **mega menu** (do not flatten every finance leaf into the top bar). Mobile bottom bar is **Inicio · Clientes · Trabajos · Más**; Vehículos, Finanzas (or Resumen Financiero), and Ajustes live in the Más Sheet (icon rows, no numbered index).
- **Finanzas vs Ajustes → Pagos:** Pagos settings are **inbound** workshop destinations for client liquidación payments (ADR 0008) **and** the owner’s own outbound payout accounts (nómina self-pay + utilidad). Member outbound accounts (`/cuentas`) and the provider log/pay (`/proveedores`) live under **Finanzas** (ADR 0009) — do not put provider CRUD in Ajustes.
- **Settings (`/ajustes`):** nested sections under `/ajustes/[section]` with internal nav (`settings-nav`, `settings-sections`) — intentional IA (#119). Owner sees taller/pagos/equipo/cuenta; administrators and members see cuenta.
- List chrome (e.g. `ListToolbar` / archive filter on clientes/vehículos) is optional per surface — do not force-clone onto `trabajos` unless product wants it.

## Loading, empty, error

- Prefer route-level skeletons (`loading.tsx` + `src/components/skeletons.tsx`).
- Lists: `EmptyState` + `copy.empty.*`.
- Pending submit buttons: show `copy.common.loading` when disabled/pending.
- Prefer `PageError` for app errors; avoid leaving an unused `PageLoading` path.

## Page shapes

- **Entity detail** (customer, vehicle): `BackLink`, `StatStrip`, cards.
- **Work hub** (job): sectioned parts / labor / photos — not the same as entity detail. Keep both templates.

## Media

- Process images on the client (`src/lib/images/process.ts`), upload via server actions to `workshop-media` under `{workshop_id}/…`.
- Sign URLs in loaders for display.

## Tests

- Prefer Vitest for schemas and pure calculations.
- One Playwright happy path exists (`tests/e2e/mechanic-flow.spec.ts`); expand e2e when a critical flow regresses — do not flood the board with coverage tickets by default.
- Actions, invite RPC, `public-job`, and owner gates are thinner than schemas/calcs — add tests when a seam regresses.

## Deferred product decisions

Do not implement inventively:

| Topic | Stub | Issue |
| --- | --- | --- |
| Subscriptions / tiers | [ADR 0006](./adr/0006-subscription-tiers.md) | #118 |
| Encryption at rest | [ADR 0007](./adr/0007-encryption-at-rest.md) | #114 |

## Known debt

Track here; no dumping-ground issues from #120.

- Share a workshop helper for RSC loaders (`customers`, `vehicles`, `maintenance`, `parts`, `labor`, `photos`, `spend`, `dashboard`) instead of duplicating `lookupWorkshopId`.
- Unify money display (`formatUsdCents` in `src/lib/money.ts`) — copies in record/cost/quote/dashboard/timeline and some detail pages.
- Align root vs `(app)` error boundaries on `PageError`; drop or deliberately use `PageLoading` in `empty-state.tsx`.
- Pending “Cargando…” on labor/parts save buttons (`record-labor-section`, `record-parts-section`).
- Optional: dedicated `loading.tsx` for auth routes and `vehiculos/nuevo`.
- Tests thin on `src/lib/actions/*`, invite RPC mapping, `public-job.ts`, owner-only gates, storage RLS integration.
