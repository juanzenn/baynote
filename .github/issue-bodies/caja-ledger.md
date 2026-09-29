## Why

After liquidaciones are confirmed, cash must land in a single workshop **Caja** so the owner can see balance and history. The shop already issues receipts — existing `completed` liquidaciones must be backfilled.

Implements Slice 1 of [ADR 0009](https://github.com/juanzenn/baynote/blob/main/docs/adr/0009-caja-and-payable-lines.md). Supersedes the “payroll as umbrella / bucket accounts” reading of #141.

## What to build

### Schema
- `caja_movements` (name flexible): `workshop_id`, `created_by`, credit/debit (or signed `amount_cents`), `kind` starting with `liquidation_credit` (reserve payout kinds), nullable `liquidation_id` FK, `notes`, timestamps
- Unique `(workshop_id, liquidation_id)` where `liquidation_id` is not null (idempotent credits)
- RLS: owner all; members no access in v1
- Balance **derived** (sum credits − sum debits), not a stored counter

### Wire-in
- On successful `confirmLiquidation` and `reportManualPayment`, insert a credit for the paid total linked to that liquidación
- **Backfill** every existing `liquidations.status = 'completed'` with `total_cents`

### UI (owner, Finanzas)
- Route e.g. `/caja`: balance hero + movement history (date, kind, linked liquidación, amount)
- Icons, tooltips, short helpers explaining that confirmed liquidaciones enter Caja
- Spanish via `copy.ts`; skeletons; `requireWorkshopOwner`

## Acceptance criteria

- [ ] Owner can open Finanzas → Caja and see current balance
- [ ] New confirm / manual report credits Caja once (idempotent)
- [ ] Existing completed liquidaciones appear as credits after backfill
- [ ] Members cannot access Caja routes/actions
- [ ] ADR 0004 owner-only table / patterns Finanzas note updated when this ships

## Out of scope

Payable owe lines; member/provider destinations; nómina or provider payouts; utilidad retiro; member overview; admin role.
