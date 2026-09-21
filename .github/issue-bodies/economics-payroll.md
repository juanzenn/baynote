## Why

Members have stakes on job labor. After client liquidations, owners need **payroll**: see what each member is owed, shop remainder, and parts-markup account — keep buckets separate — and mark paid.

## What to build

- From liquidated labor: member `share_bps` → owed; **remainder → shop**
- Liquidated **part markup** → **separate markup account** (bucket, not a named person)
- Owner reviews, marks paid, sees per-member / shop / markup totals

## Blocked by

Economics — Liquidations; builds on #95 labor roles/shares.

## Acceptance criteria

- [ ] Payroll views for member %, shop remainder, markup account (never conflated)
- [ ] Mark paid / history
- [ ] Spanish UI; owner-only; skeletons

## Out of scope

Money overview dashboard; client bills; changing labor assignment UX.
