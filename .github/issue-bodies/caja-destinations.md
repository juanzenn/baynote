## Why

Before the shop can pay people from Caja, members and service providers need **outbound payment destinations**. Providers are a Finanzas log book (delivery drivers, parts stores, machine shops). Members who sometimes run a delivery or source a part are paid as members (owe line assigned to them) — they do not need a provider row for that.

Implements Slice 2 of [ADR 0009](https://github.com/juanzenn/baynote/blob/main/docs/adr/0009-caja-and-payable-lines.md). Blocked by / follows Caja ledger issue.

## What to build

### Member payment methods
- Reuse `payment_method_kind` + field shape from `workshop_payment_methods` (Pago Móvil, Transferencia, Zelle, Binance, Efectivo)
- Rows bonded to `member_user_id`, workshop-scoped
- Owner CRUD under Finanzas
- **Required** to record a member payout later (always need a destination)

### Service providers
- Log book: name, kind (`delivery` / `parts_store` / `machine_shop` / `other`), contact notes
- **Required** bonded payment destination(s) (same kind enum / fields)
- Owner CRUD under **Finanzas** (not Ajustes → Pagos)
- Ajustes → Pagos remains inbound client destinations only (ADR 0008)

## Acceptance criteria

- [ ] Owner can manage member payment methods (Finanzas)
- [ ] Owner can create/edit/archive providers with required destinations
- [ ] Spanish UI; icons/tooltips; skeletons; owner-only
- [ ] No Caja debits in this slice unless bundled with a pay slice by choice

## Out of scope

Owe-line creation/assignment; recording payouts; Caja balance changes; member self-serve destination edit (unless product asks).
