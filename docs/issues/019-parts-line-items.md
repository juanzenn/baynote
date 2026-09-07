---
title: Add parts line items on a job
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, type:user-story, area:money, area:maintenance
---

## Why

Parts are separate from labor. Markup is workshop-wide from Settings, not a per-part field.

See `docs/mvp-spec.md` (Parts markup, Validation).

## User story

As a mechanic, I want to add several parts to a job with quantity and unit cost, and see the marked-up line total.

## Acceptance criteria

- [ ] Add / edit / remove multiple parts on a record
- [ ] Fields: name (required), part number, brand, quantity > 0, unit cost ≥ 0, notes
- [ ] Unit cost is pre-markup, stored as integer cents
- [ ] Line total uses Settings `parts_markup_bps` and round-half-up
- [ ] UI shows quantity, unit cost, line total in USD with Spanish labels (`Repuestos`)
- [ ] No inventory, stock, supplier, or per-line markup field

## Out of scope

Purchase orders, barcode scanning.
