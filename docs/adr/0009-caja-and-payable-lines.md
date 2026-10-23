# ADR 0009: Caja cash ledger + payable owe lines

- **Status:** Accepted (product model); Slices 1–5 shipped (#176 Caja, #177 destinations, #178 owe lines / Nómina, #180 proveedores / utilidad, #181 resumen)
- **Date:** 2026-09-29
- **Related:** [#139](https://github.com/juanzenn/baynote/issues/139) (liquidaciones); [#176](https://github.com/juanzenn/baynote/issues/176) Caja; [#177](https://github.com/juanzenn/baynote/issues/177) destinations; [#178](https://github.com/juanzenn/baynote/issues/178) owe lines/nómina; [#180](https://github.com/juanzenn/baynote/issues/180) proveedores/utilidad; [#181](https://github.com/juanzenn/baynote/issues/181) resumen; ADR 0002 (cents); ADR 0004 (owner gates); ADR 0008 (liquidaciones)

## Context

After client liquidaciones, the shop holds cash that must later pay members (labor and sometimes delivery/sourcing), service providers (drivers, parts stores, machine shops), and owner profit. Early economics issue #141 framed this as **payroll** with permanent markup/shop/member **buckets as accounts**. Product feedback reframed the need as:

1. A single workshop **Caja** (cash in / cash out).
2. Separate **payable owe lines** that track *who should be paid* from that cash.
3. Members may earn from labor *and* from assigned delivery/markup work; providers are a log book under Finanzas with required payment destinations.

## Decision

### Naming

| Spanish UI | Role |
| --- | --- |
| **Caja** | Workshop cash ledger + balance (Finanzas hub) |
| **Nómina** | Pay **member-assigned** owe lines (may later be a Caja section/tab, not a separate leaf) |
| **Proveedores** | Service-provider log + pay provider-assigned lines (Finanzas, not Ajustes) |
| **Utilidad** | Owner take-profit / unallocated remainder |
| **Resumen** | Owner workshop overview + member self earnings (`/resumen`; absorbs thin `/nomina`) |

Do **not** use “Payroll” / “Nómina” as the umbrella for the whole loop. Ajustes → **Pagos** stays the workshop’s configured payment methods for *client* payment (ADR 0008) and is **also** the owner’s outbound payout account. Other members’ outbound accounts live under Finanzas → Cuentas; providers under Finanzas → Proveedores.

### Layer 1 — Caja (cash)

1. One workshop-scoped ledger of movements (integer cents). Balance is **derived** (credits − debits), not a stored counter.
2. **Credit** when a liquidación reaches `completed` via owner confirm or manual report — amount = sum of liquidated units **excluding `part_base`** (shop recovery is not Caja cash). Idempotent per `liquidation_id`.
3. **Debit** when the owner records a payout (nómina, proveedor, or utilidad retiro).
4. **Backfill** credits for already-`completed` liquidaciones (shops already issuing receipts), still excluding `part_base`. Existing full-total credits: `db:backfill-caja-exclude-part-base`.
5. Manager UI/actions (`requireWorkshopManager` — owner or administrator, ADR 0005). `utilidad_retiro` stays owner-only.

### Layer 2 — Payable owe lines + shop recovery lines

Created from **liquidated** `liquidatable_units` after a liquidación completes:

| Source unit | Default |
| --- | --- |
| `labor` | **Auto-assigned** to members via `labor_assignments.share_bps` and `laborShareCents`; named-worker shares start **free** |
| `part_markup` / `part_delivery` | **Free** until the owner assigns to a **member** or a **service provider** |
| `part_base` | **Shop recovery line** (`status = shop`) — always recorded, **never assignable**, never paid via Nómina/Proveedores |

**`part_base` locked decision (2026-10-01):** Base cost of parts is transactional shop recovery, not “money owed to someone” and **not** Caja cash. Caja liquidation credits **exclude** `part_base`; the `part_base` line is an accounting history row (not shown on the Resumen dashboard). Do **not** put `part_base` in Pago de nómina or Pagar proveedores. Do **not** invent a Caja debit for base recovery.

- Pay **person** lines by **assignee**, not by line kind: members from Pago de nómina (`/caja/nomina`), providers from Pagar proveedores (`/proveedores/pagar`, free lines can assign+pay in one step).
- Payout UX: **bulk by assignee** — select unpaid lines for one member/provider, pick a required destination, one Caja debit (`nomina_payout` / `proveedor_payout`), mark lines paid.
- UI placement: **Caja sections** — Movimientos · Pago de nómina. Proveedores hosts Resumen · Pagar proveedores. Utilidad is a Finanzas leaf (`/utilidad`) for owner take-profit (`utilidad_retiro`).
- **Resumen** (`/resumen`) — owner month income + amounts still owed + compact Caja movement history; member month earned + owed + payment history (absorbs thin `/nomina`).

### Destinations / Cuentas

- Member payment methods and provider payment destinations reuse `payment_method_kind` + field shape of `workshop_payment_methods`.
- A **destination is required** to record a payout (always need somewhere to send money).
- The **workshop owner** does **not** get a separate `member_payment_methods` row set — they **share** Ajustes → Pagos (`workshop_payment_methods`) for outbound payouts (nómina self-pay and utilidad) as well as inbound client payment.
- Other members configure accounts under Finanzas → **Cuentas** (`/cuentas`).
- Service providers: name, kind (`delivery` / `parts_store` / `machine_shop` / `other`), notes, bonded destinations. Owner CRUD + pay under **Finanzas → Proveedores**.

### Utilidad remainder

- Available utilidad = `max(0, caja_balance − unpaid_person_payables)` where unpaid = free + assigned lines (not shop, not paid).
- `part_base` is **not** in Caja and is **not** withdrawable. Do not invent a Caja debit for base recovery.

### Slice order

1. **Caja** (#176) — schema + credit on confirm/manual + backfill + owner balance UI ✅  
2. **Cuentas + Proveedores** (#177) — member accounts (owner → Pagos) + providers (Finanzas) ✅  
3. **Owe lines + Nómina** (#178) — create/assign/pay member lines; debit Caja ✅  
4. **Proveedores + Utilidad** (#180) — pay providers; profit retiro ✅  
5. **Resumen** (#181) — overview (owner/member), including `part_base` shop-recovery history / parts vs profit ✅

## Consequences

- Supersedes #141’s reading of permanent markup/shop/member **accounts**. Those amounts appear as owe-line kinds / filters, not separate cash ledgers.
- Do not debit Caja without a recorded payout tied to destinations (when pay slices land).
- Do **not** assign or “pay” `part_base` shop lines; they are history for Resumen, not payables.
- Do not put provider or member outbound destinations under Ajustes → Pagos.
- Access per role follows ADR 0005: administrators run Caja / Nómina / Proveedores like the owner; Utilidad retiro is owner-only.
- Keep ADR 0004’s gate table in sync when pay modules change.
- Update ADR 0008’s “next economics” pointer from “payroll (#141)” to this ADR / successor issues.

## Non-goals (this ADR)

- Fiscal e-invoicing, Stripe, subscriptions (#118).
- Full member Finanzas write access.
