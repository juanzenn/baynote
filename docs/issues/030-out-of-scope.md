---
title: MVP out of scope — do not build these
milestone: Foundation
labels: mvp, priority:p0, type:docs
---

## Why

Write this down so later PRs do not sneak excluded product into the first version.

Canonical list: `docs/mvp-spec.md` (Out of scope, Locked decisions).

## User story

As a maintainer, I want a single issue that records what we explicitly refused in the grill.

## Not in MVP

- Vehicle-owner accounts, invites, or share links
- Magic links / OAuth
- Staff roles or technician users
- Vehicle transfer between customers
- Hard delete of customers, vehicles, or completed records
- Global or list search
- In-app call / email / SMS / WhatsApp
- Discount, tax, VAT
- Per-part markup field (markup is Settings only)
- Inventory, suppliers, payments, scheduling
- Native apps, PWA, offline
- Dark mode
- Multiple currencies or km/miles switcher
- Audit log
- English UI or a language switcher (Spanish is the product language)
- Domain/DNS (later: `baynote.juanalvarez.dev`)

## Acceptance criteria

- [ ] This issue stays open as a checklist until the MVP ships, or is converted to a discussion after launch
- [ ] New feature PRs that match this list are out of scope unless the spec is updated first
