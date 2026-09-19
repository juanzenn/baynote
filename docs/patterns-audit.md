# Pattern audit (#120)

Findings from a codebase sweep (2026-09). Format: inconsistency or gap → where → recommended house style.

This file is the #120 acceptance artifact. Distilled house style lives in [`patterns.md`](./patterns.md). Before closing #120, fold remaining **Known debt** into `patterns.md` and treat this file as historical (or remove it).

## Already consistent (majority usage)

| Area | House style |
| --- | --- |
| Copy | Spanish UI via `src/lib/copy.ts`; English docs/code comments |
| Tenancy | Domain rows scoped by `workshop_id`; membership edges use `user_id` |
| Mutations | Server actions + `requireWorkshop` / `requireWorkshopOwner` + Zod `safeParse` |
| Reads | RSC pages + `src/lib/*` loaders with `.eq("workshop_id", …)` (+ RLS) |
| Loading | Route `loading.tsx` + `src/components/skeletons.tsx`; sr-only `copy.common.loading` |
| Empty states | `EmptyState` + `copy.empty.*` |
| Forms | React Hook Form + Zod + sonner; full-page forms (no product Sheets) |
| Settings | Numbered stacked sections on `/ajustes` |
| Money | Integer cents / bps; math in `src/lib/calculations/` |
| Media | Client `processWorkshopImage` → server upload under `workshop-media` / `{workshop_id}/…` |

## Findings

### 1. Loader auth duplication

- **Where:** `src/lib/customers.ts`, `vehicles.ts`, `maintenance.ts`, `parts.ts`, `labor.ts`, `photos.ts`, `spend.ts`, `dashboard.ts` — each repeats `createClient` → `getUser` → `lookupWorkshopId` → `.eq("workshop_id", …)`.
- **House style:** Actions already use `requireWorkshop()` from `src/lib/workshop.ts`. Prefer a shared loader helper (or `requireWorkshop` with a read-friendly error path) instead of reimplementing membership lookup.
- **Debt:** Known; do not invent a second tenancy model.

### 2. Mutation UX split (redirect vs toast)

- **Where:** Redirect on success — e.g. `src/lib/actions/customers.ts`, auth/invite. JSON + client toast + `router.push` — maintenance, parts, labor, many vehicle flows.
- **House style:** Either is acceptable for now; pick one lane when touching a form family. Prefer redirect for full-page entity create/edit; stay + toast for in-page job line edits.
- **Debt:** Documented split, not a forced rewrite.

### 3. Money display helpers duplicated

- **Where:** Local `formatUsd` in `record-labor-section.tsx`, `record-parts-section.tsx`, `record-cost-summary.tsx`, `client-quote-summary.tsx`, `dashboard.ts`, `timeline.ts`; inline `` `$${centsToDollarString(...)}` `` on customer/vehicle detail pages.
- **House style:** One export (e.g. `formatUsdCents`) from `src/lib/money.ts`.
- **Debt:** Tiny; fix when next touching money display.

### 4. Unused / divergent loading & error chrome

- **Where:** `PageLoading` in `src/components/empty-state.tsx` is unused. `src/app/error.tsx` is plain markup; `src/app/(app)/error.tsx` uses `PageError`.
- **House style:** Skeleton-first route loaders; `PageError` for app errors. Drop or use `PageLoading` deliberately.
- **Debt:** Low priority.

### 5. Pending button copy gaps

- **Where:** `record-labor-section.tsx` / `record-parts-section.tsx` keep static save labels while `pending` disables the button.
- **House style:** `{pending ? copy.common.loading : …}` like other forms.
- **Debt:** Low priority.

### 6. Missing dedicated `loading.tsx` on some routes

- **Where:** Auth routes (`iniciar-sesion`, `crear-cuenta`), `vehiculos/nuevo`; fall back to coarser parent loaders.
- **House style:** Page-level skeletons where siblings already have them.
- **Debt:** Optional parity.

### 7. List chrome unevenness

- **Where:** Clientes/vehículos use `ListToolbar` / archive filter; `trabajos/page.tsx` does not.
- **House style:** Align only when product needs archive/filter on jobs — not a forced visual clone.
- **Debt:** Product call, not automatic cleanup.

### 8. Detail page templates (intentional)

- **Where:** Customer/vehicle details use `StatStrip` + cards; job detail is a work hub (sections for parts/labor/photos).
- **House style:** Two templates — document and keep; do not merge into one layout.

### 9. Three access modes (intentional)

- **Where:** Member session (app + RLS), owner actions (`requireWorkshopOwner`), public token (`src/lib/public-job.ts`, `/t/[token]`).
- **House style:** See [ADR 0004](./adr/0004-data-access-architecture.md). Do not collapse public share into member loaders.

### 10. Admin client & RLS sources

- **Where:** `src/lib/supabase/admin.ts` (`createAdminClient`) unused in app code. RLS lives in both `db/schema.ts` (Drizzle policies) and `db/extras.sql` (helpers, storage, RPC).
- **House style:** Service role for seed/scripts only. Treat schema + extras as a paired surface when changing RLS.
- **Debt:** Unused admin import is fine until a script needs it.

### 11. Test coverage skew

- **Covered well:** Zod schemas, money/quote calculations, skeletons, image pipeline pure logic, one e2e happy path (`tests/e2e/mechanic-flow.spec.ts`).
- **Thin:** `src/lib/actions/*`, workshop loaders, invite RPC mapping, `public-job.ts`, owner-only gates, storage RLS integration.
- **House style:** Prefer unit tests for pure money/validation; add action/loader tests when a seam regresses.
- **Debt:** Known; not a dumping-ground ticket from #120.

### 12. Settings IA

- **Where:** `/ajustes` numbered sections in `src/components/settings-forms.tsx`.
- **House style:** Numbered stacked sections are the accepted settings IA (#119). Not debt.

## Related

- Issue: [#120](https://github.com/juanzenn/baynote/issues/120)
- Living patterns: [`patterns.md`](./patterns.md)
- ADRs: [`adr/`](./adr/)
