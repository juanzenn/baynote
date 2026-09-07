---
title: Vitest — money, markup, upcoming due, and Zod schemas
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:test, area:money
---

## Why

Cost math and due logic are small, easy to get wrong, and painful in production.

See `docs/mvp-spec.md` (Locale and money, Upcoming service).

## User story

As a developer, I want unit tests for cents math, markup, labor, due windows, and validation schemas so pricing stays trustworthy.

## Acceptance criteria

- [ ] Vitest installed (npm) and `npm test` runs
- [ ] Tests: part line total with markup bps (including 0% and round-half-up)
- [ ] Tests: labor total from minutes + hourly cents
- [ ] Tests: record total = parts + labor
- [ ] Tests: upcoming due (date window, km window, both, neither)
- [ ] Tests: km update helper (higher, equal, lower)
- [ ] Tests: customer contact Zod (name + phone or email)
- [ ] Tests: non-negative km, quantity > 0

## Out of scope

Playwright (M4). Snapshot tests of React trees.
