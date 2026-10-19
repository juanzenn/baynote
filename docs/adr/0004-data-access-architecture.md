# ADR 0004: Data access architecture (and role gates)

- **Status:** Accepted
- **Date:** 2026-09-19 (role gates updated 2026-10-19)
- **Related:** ADR 0001 (tenancy), ADR 0005 / [#116](https://github.com/juanzenn/baynote/issues/116) (permission matrix)

## Context

Baynote needs a clear story for who can read and write workshop data: signed-in members, owners and administrators doing admin, and unauthenticated holders of a public share token. Without that, agents invent per-screen authz or weaken RLS.

## Decision

### Architecture

1. **Cookie-scoped Supabase client + anon key + user JWT** for app CRUD. RLS is the database backstop. Service role is for seed/admin scripts only (`src/lib/supabase/admin.ts`) — never for ordinary product CRUD.
2. **Mutations** go through server actions after `requireWorkshop()`, `requireWorkshopManager()`, or `requireWorkshopOwner()`. Zod `safeParse` at the action boundary.
3. **Reads** use RSC pages + `src/lib/*` loaders that filter by `workshop_id` (belt-and-suspenders with RLS). Prefer converging loaders on shared workshop helpers over duplicating membership lookups (patterns debt).
4. **Four access modes:**
   - **Member session** — authenticated workshop member; default domain read/write.
   - **Manager action** — owner or administrator; finances and job labor money (ADR 0005).
   - **Owner action** — workshop configuration, team, owner profit.
   - **Public token** — ADR 0003; no workshop membership required.

### Gates (shipped)

Full matrix: [ADR 0005](./0005-permission-matrix.md).

| Surface | Gate |
| --- | --- |
| Workshop economics / name settings | `requireWorkshopOwner` (`src/lib/actions/settings.ts`); UI owner-only in settings |
| Labor roles catalog writes | `requireWorkshopOwner` (`src/lib/actions/labor-roles.ts`); owner-only RLS writes, member read |
| Payment methods (Ajustes → Pagos) | Edit: `requireWorkshopOwner`. Read: `requireWorkshopManager` (nómina destination for the owner) |
| Team list, invite create/revoke, member role changes | `requireWorkshopOwner` (`src/lib/actions/team.ts`, `set_workshop_member_role` RPC) |
| Utilidad retiro (`/utilidad`) | `requireWorkshopOwner` (ADR 0009 / #180); destination from Ajustes → Pagos |
| Liquidaciones (list/detail/confirm) | `requireWorkshopManager`; public token path for customer payment (ADR 0008) |
| Caja cash ledger (`/caja`) | `requireWorkshopManager` (ADR 0009 / #176); members have no access |
| Cuentas (`/cuentas`) — member/admin outbound payment accounts; owner reuses Ajustes → Pagos | `requireWorkshopManager` (ADR 0009 / #177) |
| Proveedores log book + pay (`/proveedores`, `/proveedores/pagar`) | `requireWorkshopManager` (ADR 0009 / #177–#180) |
| Payable owe lines + Nómina (`/caja/nomina`, `/caja/asignar`) | `requireWorkshopManager` (ADR 0009 / #178); members self-read via Resumen |
| Resumen (`/resumen`) | Manager: workshop-wide overview. Member: self earnings only (`requireWorkshop`) |
| Labor entry create/update/delete on a job | `requireWorkshopManager` (`src/lib/actions/labor.ts`); members get a read-only list of lines they are assigned to (no line money, no assignment widget) |
| Labor assignment (worker share) create/update/delete on a job | `requireWorkshopManager` (`src/lib/actions/labor-assignments.ts`); UI hides the assignment widget for members |

Everything else domain-related (customers, vehicles, jobs, parts, photos) uses **member** `requireWorkshop`. Member job cost summary shows parts subtotal + personal commission only (no full labor subtotal or job total).

## Consequences

- Do not make settings/team member- or administrator-writable “for convenience” without updating ADR 0005.
- Loader duplication and unused admin client are implementation debt, not permission policy.
- Evidence: `src/lib/workshop.ts`, `src/lib/actions/*`, `db/schema.ts`, `db/extras.sql`, ADR 0003.
