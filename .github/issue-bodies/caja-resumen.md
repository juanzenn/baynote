## Why

Owners need a readable **money overview**; members need to see when they were paid, monthly/historical totals, and on which jobs / for what (labor vs delivery vs sourcing). Thin member nómina views should eventually land here.

Implements Slice 5 of [ADR 0009](https://github.com/juanzenn/baynote/blob/main/docs/adr/0009-caja-and-payable-lines.md). Closest successor to old money-overview (#142). Blocked by Caja + owe lines + at least one pay path.

## What to build

- Owner: revenue into Caja, por pagar vs pagado, caja trend, labor vs markup/delivery mix (exact KPIs at implementation time)
- Members: own earnings monthly/historically by job/action
- Spanish UI; icons/helpers; skeletons
- Admin role only when ADR 0005 / #116 un-deferred — until then owner-only + member self-read

## Acceptance criteria

- [ ] Owner overview digests live Caja + owe/pay data (no invented SaaS billing / #118)
- [ ] Member can see own paid history / totals without seeing full workshop Caja
- [ ] Absorbs or replaces temporary member nómina read UI

## Out of scope

Stripe/checkout; fiscal reporting; inventing RBAC matrix; changing liquidación client flows.
