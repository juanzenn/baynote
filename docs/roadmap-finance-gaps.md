# Roadmap — finance corrective gaps

Sequenced issue drafts to close corrective gaps from the feature landscape.
**Finance first.** Settings / people / IA are Wave E (parked).

Companion canvas: agent run “Baynote gap roadmap” (not committed).

Existing parallel FX track (do not block Wave A):

| Issue | Title |
| --- | --- |
| [#189](https://github.com/juanzenn/baynote/issues/189) | Exchange rates — BCV rate and workshop payment rate |
| [#190](https://github.com/juanzenn/baynote/issues/190) | Parts and money screens — optional bolívar price (REF) |

Still deferred (not this roadmap): #118 subscriptions, #114 encryption, #100 inventory, #101 tasks.

---

## Filing order

1. **A1** (p0) — discard open liquidación + orphan cleanup  
2. **B1** (p1) — unassign / reassign unpaid owe lines  
3. **C1** (p1) — Caja void / reverse payouts  
4. **D1** (p1) — plan de pagos manager gates  
5. **D2** (p2) — cancel payment plan without settling  
6. **E\*** — later (settings / people / IA)

---

## Wave A — Liquidación corrective

### A1 — Liquidaciones — discard / cancel open order + orphan cleanup

**Labels:** `priority:p0` · `type:feature` · `type:user-story` · `bug` · `area:money`

#### Why

A shop created an `in_progress` liquidación, then the job was not going to be done. They could not delete the liquidación, cancelled/removed the job instead, and the liquidación stayed open at $0. ADR 0008 sync correctly drops drafting-attached units when a job is no longer syncable, but nothing closes the empty liquidación.

#### What to build

- Manager action to discard/cancel a liquidación that is still `in_progress` (and define policy for `waiting_on_payment` / `in_review` — prefer return-to-progress then discard, or explicit cancel that releases attached units to `free`).
- On discard: release attached units to `free` (or delete drafting-attached), clear share token / public page, leave an audit-friendly outcome (`cancelled` status preferred over hard-delete once ever sent).
- When job cancel/draft/discard sync removes the last drafting-attached units from an `in_progress` liquidación, either auto-close that empty open liquidación **or** block job cancel with a clear Spanish error linking to discard-liquidación first.
- List/detail UI: discard control + confirm dialog (`src/lib/copy.ts`).
- Vitest for unit release + empty-orphan policy; thin action test if practical.

#### Acceptance criteria

- [ ] Manager can discard an `in_progress` liquidación; attached units become free again (or equivalent documented release)
- [ ] Public share for that liquidación stops working after discard/cancel
- [ ] Cancelling or discarding a job cannot leave a customer with an open $0 liquidación — either blocked with guidance or auto-cleaned
- [ ] Spanish UI; `requireWorkshopManager`; skeletons/toasts per patterns
- [ ] One open non-completed liquidación per customer invariant preserved

#### Blocked by

None — can start immediately.

#### Out of scope

Deleting completed liquidaciones / rewriting Caja history; reverse of confirm/manual payment; settings / team changes.

---

## Wave B — Owe-line corrective

### B1 — Finanzas — unassign / reassign unpaid owe lines

**Labels:** `priority:p1` · `type:feature` · `type:user-story` · `area:money`

#### Why

`free` → `assigned` is one-way today. Mis-assigning markup/delivery (or needing a human fix on auto labor before pay) forces bad Nómina/Proveedores payouts.

#### What to build

- Manager actions: unassign (`assigned` → `free`) and reassign (change member/provider) for **unpaid** lines only.
- Refuse when status is `paid` or `shop` (`part_base`).
- UI on Proveedores → Pagar and/or Nómina boards — keep IA consistent with ADR 0009 (`/caja/asignar` already redirects to `/proveedores/pagar`).
- Vitest for status transitions; Spanish copy + confirm where destructive.

#### Acceptance criteria

- [ ] Unpaid assigned lines can return to free
- [ ] Unpaid assigned lines can move to another member or provider
- [ ] Paid and shop lines cannot be unassigned
- [ ] Spanish UI; `requireWorkshopManager`

#### Blocked by

A1 recommended first (not hard-blocked).

#### Out of scope

Editing owe amounts; reversing a paid line (C1); changing labor assignment % on the job after liquidation.

---

## Wave C — Caja corrective

### C1 — Finanzas — Caja void / reverse mistaken payouts

**Labels:** `priority:p1` · `type:feature` · `type:user-story` · `area:money`

#### Why

Caja is append-only from product events. A wrong nómina, proveedor, or `utilidad_retiro` debit permanently skews balance and Resumen with no corrective path short of SQL.

#### What to build

- Product rule: reverse via **compensating movement** (do not silent-edit/delete rows) — preserve audit trail.
- Manager (owner for `utilidad_retiro`) can void a payout movement: create compensating credit; reopen affected owe lines to unpaid `assigned` when the debit was `nomina_payout` / `proveedor_payout`.
- Utilidad retiro reverse: owner-only; compensating credit; available utilidad math stays consistent.
- UI from Caja Movimientos row action with strong confirm.
- Vitest for balance after void; do **not** allow void of `liquidation_credit` without a separate product decision.

#### Acceptance criteria

- [ ] Mistaken nómina/proveedor payout can be voided; owe lines return to unpaid assigned
- [ ] Mistaken `utilidad_retiro` can be voided by owner
- [ ] Original movement remains visible; compensating movement is clear in UI
- [ ] Spanish UI; role gates match ADR 0005

#### Blocked by

B1 recommended (prefer reassignment while still unpaid).

#### Out of scope

Free-form manual Caja journal entries; editing `liquidation_credit` amounts; fiscal void documents.

---

## Wave D — Plan de pagos polish

### D1 — Liquidaciones — plan de pagos manager gates (match liquidaciones)

**Labels:** `priority:p1` · `type:feature` · `area:money`

#### Why

Administrators already run liquidaciones (ADR 0005 manager). Payment-plan write actions still use `requireWorkshopOwner`, so admins hit a dead end on abonos for the same client order.

#### What to build

- Move payment-plan write actions to `requireWorkshopManager` (product default: align with liquidaciones).
- UI: members cannot manage plans; admins get the same affordances as owner.
- Update ADR 0005 / 0008 gate notes if behavior changes.

#### Acceptance criteria

- [ ] Administrator can create and update unpaid payment plans on a liquidación they can already manage
- [ ] Member still cannot
- [ ] Existing owner flows unchanged
- [ ] Docs/ADR gate table updated

#### Blocked by

A1 preferred first.

#### Out of scope

Cancel-without-settle (D2); public installment UX redesign.

---

### D2 — Liquidaciones — cancel payment plan without settling remainder

**Labels:** `priority:p2` · `type:feature` · `area:money`

#### Why

Leftover cuotas cancel today only as a side effect of remainder/full settlement. Shops sometimes need to abandon abonos and return to a single waiting payment order without collecting.

#### What to build

- Manager action: cancel active plan → cancel open installments; liquidación returns to a defined `waiting_on_payment` / `in_progress` policy; attached units stay held or release per documented rule.
- Does not mark units liquidated; does not credit Caja.
- Spanish confirm copy explaining client public installment links stop working.

#### Acceptance criteria

- [ ] Active plan can be cancelled without a payment
- [ ] Open installment public tokens stop accepting payment
- [ ] No Caja credit and no unit → `liquidated` from cancel alone
- [ ] Spanish UI; manager gate

#### Blocked by

D1.

#### Out of scope

Editing paid installments; partial refunds.

---

## Wave E — Later (settings / people / IA)

Park until Waves A–C ship. Full bodies for filing when ready:

### E1 — Equipo — remove member from workshop

**Labels:** `priority:p2` · `type:feature` · `area:settings` · `area:auth`

Owner can flip roles but cannot remove a departed mechanic. Define fate of unpaid owe lines assigned to that member (block remove vs require reassign). Never remove the sole owner. Out of scope: ownership transfer, delete workshop, multi-workshop switch.

### E2 — Trabajos — archive completed / cancelled jobs

**Labels:** `priority:p2` · `type:feature` · `area:maintenance`

Soft archive/restore like clientes/vehículos. Block or guide when an open liquidación still holds units from that job. Depends on A1. Out of scope: hard delete of non-draft jobs.

### E3 — Proveedores detail page + share-token rotate

**Labels:** `priority:p3` · `type:feature` · `area:money` · `area:ui`

`routes.provider(id)` has no detail page (edit-only). Add provider detail; add rotate `share_token` for jobs and liquidaciones (invalidate old links).

### E4 — Cuentas — member self-serve outbound payment methods

**Labels:** `priority:p3` · `type:feature` · `area:settings` · `area:money`

Members upsert own `member_payment_methods`; managers retain view/pay. Owner keeps Ajustes → Pagos.
