## Why

Caja holds cash; the shop still needs **payable owe lines** — who should be paid from that cash. Labor splits automatically to members; parts markup (recargo) and delivery (entrega) float **free** until the owner assigns them to a member or a service provider. Members can be paid for labor *and* for assigned delivery/sourcing work from the Nómina surface.

Implements Slice 3 of [ADR 0009](https://github.com/juanzenn/baynote/blob/main/docs/adr/0009-caja-and-payable-lines.md). Blocked by Caja ledger + destinations.

## What to build

### Owe lines (from liquidated units)
| Source | Default |
| --- | --- |
| `labor` | Auto-assign via `labor_assignments.share_bps` + `laborShareCents` |
| `part_markup` / `part_delivery` | Free until assigned to member or provider |
| `part_base` | No person owe line by default (stays in Caja / utilidad) |

- Create lines when a liquidación completes (and backfill companion for already-liquidated units if needed)
- Owner assigns free lines to member or provider

### Nómina (pay members)
- List member-assigned unpaid lines
- Record payment using a **required** member payment destination; mark paid; **debit Caja**
- Payment UX (bulk vs per-line vs batch order) — define in implementation; document in PR
- UI placement: prefer **extension of Caja** (section/tab) rather than a new Finanzas leaf — finalize in this slice
- Thin member self-view of own paid/unpaid (temporary; expected to move to Resumen)

## Acceptance criteria

- [ ] Completing a liquidación creates labor owe lines auto-assigned to members
- [ ] Markup/delivery lines start free and can be assigned to member or provider
- [ ] Owner can record member payments with destination; Caja decreases; history preserved
- [ ] Spanish UI; icons/tooltips/helpers for free vs assigned vs paid; owner-only gates
- [ ] Vitest for share split / line creation rules

## Out of scope

Provider payout UI (next slice); utilidad sweep UI; full Resumen dashboard; changing labor assignment UX on jobs; client bills (#140).
