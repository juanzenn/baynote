## Why

Free owe lines (recargo / entrega) and other costs get assigned to **service providers**; the owner pays them from Caja. Unallocated remainder and shop recovery become **Utilidad** (profit retiro). Same debit-Caja pattern as Nómina, different assignee.

Implements Slice 4 of [ADR 0009](https://github.com/juanzenn/baynote/blob/main/docs/adr/0009-caja-and-payable-lines.md). Blocked by destinations + owe lines / nómina.

## What to build

### Proveedores (pay)
- List provider-assigned unpaid owe lines
- Record payment with **required** provider destination; mark paid; **debit Caja**
- Payment history; icons/tooltips
- Payment UX aligned with whatever Nómina slice chose (bulk vs other) unless product diverges

### Utilidad
- Owner can sweep unassigned free lines and/or take profit / shop remainder as explicit Caja debits with clear labeling
- History of retiros

## Acceptance criteria

- [ ] Owner can pay provider-assigned lines; Caja decreases
- [ ] Owner can record utilidad movements; Caja decreases
- [ ] Spanish UI; Finanzas placement; owner-only; skeletons

## Out of scope

Creating the provider log book (destinations slice); member nómina pay UI; Resumen KPIs; fiscal invoicing.
