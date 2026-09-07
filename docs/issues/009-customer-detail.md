---
title: Customer detail page
milestone: M1 — Customers & vehicles
labels: mvp, priority:p0, type:feature, type:user-story, area:customers
---

## Why

The customer page is the hub for adding cars — the #1 milestone.

See `docs/mvp-spec.md`.

## User story

As a mechanic, I want to open a customer and see their details and vehicles so I can add another car or jump into one.

## Acceptance criteria

- [ ] Shows name, contact fields, notes, status
- [ ] Shows vehicle count and list of associated vehicles
- [ ] **Add vehicle** action (can land as a link to the add-vehicle form)
- [ ] Opening a vehicle goes to vehicle detail (placeholder OK until that issue)
- [ ] Recent maintenance activity: hide or empty until M3; do not fake data
- [ ] Total historical spending: hide or `$0.00` until completed jobs exist in M3
- [ ] Works on phone-width screens

## Out of scope

Search maintenance history, contact buttons, owner view.
