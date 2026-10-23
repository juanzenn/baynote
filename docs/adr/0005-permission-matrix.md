# ADR 0005: Permission matrix (owner / administrator / member)

- **Status:** Accepted
- **Date:** 2026-10-19
- **Related:** [#116](https://github.com/juanzenn/baynote/issues/116), ADR 0001 (tenancy), ADR 0004 (data access), ADR 0008 (liquidaciones), ADR 0009 (Caja / owe lines)

## Context

Multi-user workshops need someone other than the owner to run day-to-day money (liquidaciones, Caja, nómina, proveedores) without also handing over the workshop's configuration. The binary `owner` / `member` model forced the owner to do all financial work personally.

## Decision

### Roles

`workshop_member_role` = `owner` | `administrator` | `member`.

| Spanish UI | Role | Meaning |
| --- | --- | --- |
| Propietario | `owner` | One per workshop (signup). Full control, including workshop configuration and team. |
| Administrador | `administrator` | Member + finances. Sees and operates everything the owner does, except workshop configuration, team, and owner profit. |
| Miembro | `member` | Shop floor: domain data + own earnings. |

**Manager** = `owner` or `administrator` (`requireWorkshopManager` / `is_workshop_manager`).

### Matrix

| Surface | Owner | Administrator | Member |
| --- | --- | --- | --- |
| Domain CRUD (clientes, vehículos, trabajos, partes, fotos) | yes | yes | yes |
| Labor lines + assignments on a job; full job cost | yes | yes | assigned lines only; parts subtotal + own commission |
| Liquidaciones (list / create / send / confirm) | yes | yes | no |
| Caja ledger + Pago de nómina + assign owe lines | yes | yes | no |
| Proveedores (log book + pay) | yes | yes | no |
| Cuentas (member outbound accounts) | yes | yes | no |
| Resumen | workshop overview | workshop overview | own earnings |
| Utilidad retiro (owner take-profit) | yes | no | no |
| Ajustes → Taller (name, markup, default labor rate) | yes | no | no |
| Labor roles catalog (create / edit / archive) | yes | no (read for assignment) | no (read) |
| Ajustes → Pagos (workshop payment methods) | edit | read only (nómina destination for the owner) | no |
| Ajustes → Equipo (roster, invites, role changes) | yes | no | no |
| Ajustes → Cuenta | yes | yes | yes |
| Ownership transfer / delete workshop (not built) | owner only when built | no | no |

### Role changes

- Only the owner changes roles, from Ajustes → Equipo.
- Allowed transitions: `member` ↔ `administrator`. The owner row is never changed, and nobody is promoted to `owner`.
- Writes go through the `set_workshop_member_role` SECURITY DEFINER RPC; `workshop_members` stays without direct client writes.
- Invites always join as `member`.

### Payouts

Administrators are paid like members: outbound accounts under Finanzas → Cuentas (`member_payment_methods`). Only the owner uses Ajustes → Pagos as their payout destination.

### Enforcement

- App: `requireWorkshopOwner` for owner rows above, `requireWorkshopManager` for manager rows, `requireWorkshop` for member rows (`src/lib/workshop.ts`).
- DB: `is_workshop_owner` / `is_workshop_manager` / `is_workshop_member` helpers in `db/extras.sql`. Caja `utilidad_retiro` inserts require owner even though the ledger is manager-writable. `labor_roles` writes are owner-only.

## Consequences

- New Finanzas surfaces default to manager; workshop configuration and team default to owner.
- Adding more roles or per-resource ACLs needs a new ADR that supersedes this one.
- Evidence: `db/schema.ts`, `db/extras.sql`, `src/lib/workshop.ts`, `src/lib/actions/team.ts`, `src/lib/shell-nav.ts`, `src/lib/settings-sections.ts`.
