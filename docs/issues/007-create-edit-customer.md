---
title: Create and edit a customer (phone or email required)
milestone: M1 — Customers & vehicles
labels: mvp, priority:p0, type:feature, type:user-story, area:customers
---

## Why

Top-priority milestone: a mechanic must be able to put a person in the notebook before cars or jobs exist.

See `docs/mvp-spec.md` (Validation, Locked decisions).

## User story

As a mechanic, I want to add a customer with their name and at least a phone number or email so I can attach vehicles to them later.

## Acceptance criteria

- [ ] Customers list (`Clientes`; active customers; newest first is fine)
- [ ] Add customer form in Spanish (`Agregar cliente`)
- [ ] Edit customer form in Spanish
- [ ] Required: full name (`Nombre`)
- [ ] Required: at least one of phone **or** email (both allowed)
- [ ] Optional: the other contact field, address, notes, preferred contact method (`phone` | `email` | `either`)
- [ ] Status defaults to `active`
- [ ] Customer is scoped to the signed-in user (RLS + app)
- [ ] Validation errors are inline Spanish; cannot save name-only
- [ ] No search UI

## Technical notes

React Hook Form + Zod on client and server.

Do **not** add “call” / `tel:` / `mailto:` buttons.

## Out of scope

Archive UI (next issue), customer spend, search, owner login.
