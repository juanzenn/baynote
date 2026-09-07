---
title: Job cost summary (parts + labor, USD cents)
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, type:user-story, area:money
---

## Why

The mechanic and (later) the owner need a clear parts vs labor split. No discounts, no tax.

See `docs/mvp-spec.md` (Locale and money, Status rules).

## User story

As a mechanic, I want each job to show parts subtotal, labor subtotal, and total in dollars so I know what the work costs.

## Acceptance criteria

- [ ] Record summary shows parts subtotal, labor subtotal, total (`Repuestos`, `Mano de obra`, `Total`)
- [ ] Totals recompute when lines or Settings markup change
- [ ] No discount line, no tax line
- [ ] Customer historical spend and vehicle total cost sum **completed** records only
- [ ] Display `$1,234.56` from integer cents
- [ ] Shared calculation helpers in `lib/calculations/` (or equivalent)

## Out of scope

Invoices, PDF, payments.
