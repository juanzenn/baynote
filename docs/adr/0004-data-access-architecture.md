# ADR 0004: Data access architecture (and v0 owner gates)

- **Status:** Accepted
- **Date:** 2026-09-19
- **Related:** ADR 0001 (tenancy), Deferred ADR 0005 / [#116](https://github.com/juanzenn/baynote/issues/116) (full permission matrix)

## Context

Baynote needs a clear story for who can read and write workshop data: signed-in members, owners doing admin, and unauthenticated holders of a public share token. Without that, agents invent per-screen authz or weaken RLS.

## Decision

### Architecture

1. **Cookie-scoped Supabase client + anon key + user JWT** for app CRUD. RLS is the database backstop. Service role is for seed/admin scripts only (`src/lib/supabase/admin.ts`) — never for ordinary product CRUD.
2. **Mutations** go through server actions after `requireWorkshop()` (or `requireWorkshopOwner()`). Zod `safeParse` at the action boundary.
3. **Reads** use RSC pages + `src/lib/*` loaders that filter by `workshop_id` (belt-and-suspenders with RLS). Prefer converging loaders on shared workshop helpers over duplicating membership lookups (patterns debt).
4. **Three access modes:**
   - **Member session** — authenticated workshop member; default domain read/write.
   - **Owner action** — subset of admin mutations (see v0 below).
   - **Public token** — ADR 0003; no workshop membership required.

### v0 owner-only surfaces (shipped)

Until #116 lands a full matrix, treat these as **Accepted product behavior**:

| Surface | Gate |
| --- | --- |
| Workshop economics / name settings | `requireWorkshopOwner` (`src/lib/actions/settings.ts`); UI owner-only in settings |
| Payment methods (Ajustes → Pagos) | `requireWorkshopOwner`; see also ADR 0008 |
| Liquidaciones (list/detail/confirm) | `requireWorkshopOwner`; public token path for customer payment (ADR 0008) |
| Caja cash ledger (`/caja`) | `requireWorkshopOwner` (ADR 0009 / #176); members have no access |
| Cuentas (`/cuentas`) — member outbound payment accounts; owner reuses Ajustes → Pagos | `requireWorkshopOwner` (ADR 0009 / #177) |
| Proveedores log book + pay (`/proveedores`, `/proveedores/pagar`) | `requireWorkshopOwner` (ADR 0009 / #177–#180) |
| Payable owe lines + Nómina (`/caja/nomina`, `/caja/asignar`) | `requireWorkshopOwner` (ADR 0009 / #178); members self-read via Resumen |
| Utilidad retiro (`/utilidad`) | `requireWorkshopOwner` (ADR 0009 / #180); destination from Ajustes → Pagos |
| Resumen (`/resumen`) | Owner: workshop-wide overview (`requireWorkshopOwner` data). Member: self earnings only (`requireWorkshop`) |
| Team list, invite create/revoke, member role changes | `requireWorkshopOwner` (`src/lib/actions/team.ts`) |
| Labor entry create/update/delete on a job | `requireWorkshopOwner` (`src/lib/actions/labor.ts`); members get a read-only list of lines they are assigned to (no line money, no assignment widget) |
| Labor assignment (worker share) create/update/delete on a job | `requireWorkshopOwner` (`src/lib/actions/labor-assignments.ts`); UI hides the assignment widget for members |

Everything else domain-related (customers, vehicles, jobs, parts, photos) uses **member** `requireWorkshop` unless #116 says otherwise. Member job cost summary shows parts subtotal + personal commission only (no full labor subtotal or job total).

## Consequences

- Do not make settings/team member-writable “for convenience” without updating this ADR and #116.
- Do not invent additional roles in app code while ADR 0005 is Deferred.
- Loader duplication and unused admin client are implementation debt, not permission policy.
- Evidence: `src/lib/workshop.ts`, `src/lib/actions/*`, `db/schema.ts`, `db/extras.sql`, ADR 0003.
