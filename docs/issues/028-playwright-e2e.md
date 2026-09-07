---
title: Playwright coverage for the core mechanic flows
milestone: M4 — Dashboard & polish
labels: mvp, priority:p3, type:test
---

## Why

The original stack called for e2e on the notebook workflow. Search and contact are not in MVP, so do not test them.

See `docs/mvp-spec.md`.

## User story

As a developer, I want Playwright to sign in, create a customer, add two cars, log a job with parts, labor, and a photo, and show that job on the vehicle timeline.

## Acceptance criteria

- [ ] Playwright installed (npm); `npx playwright test` documented
- [ ] Flow: sign up or seed login
- [ ] Flow: create customer (phone or email)
- [ ] Flow: add two vehicles to that customer
- [ ] Flow: create maintenance record with one part, one labor line, one photo
- [ ] Flow: complete the job; vehicle timeline shows it; vehicle km updates if higher
- [ ] Flow: archive customer; history still reachable via archived toggle
- [ ] No tests for search or in-app contact
- [ ] Visible UI copy asserted in Spanish (e.g. Clientes, Agregar trabajo), not English

## Technical notes

Use a dedicated Supabase test project or local strategy documented in the PR. Do not leak service-role keys.

## Out of scope

Visual regression, cross-browser matrix beyond one reliable browser in CI.
