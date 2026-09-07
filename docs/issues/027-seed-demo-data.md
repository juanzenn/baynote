---
title: Seed / demo data for a believable workshop
milestone: M4 — Dashboard & polish
labels: mvp, priority:p3, type:feature, area:foundation
---

## Why

Portfolio and friend demos need more than empty tables. Seed is not production onboarding.

See `docs/mvp-spec.md`.

## User story

As a developer (and as Juan showing the app), I want a documented way to fill one workshop with customers, cars, jobs, parts, labor, and photos.

## Acceptance criteria

- [ ] Repeatable seed script or documented SQL against a demo user
- [ ] At least 2 customers, 3 vehicles, mix of record statuses
- [ ] At least one job with parts, labor, before/after photos, next service
- [ ] Money in USD cents; km not miles; dates valid
- [ ] README or `docs/` explains how to run seed **without** clobbering a real friend’s data by default

## Out of scope

Faker-generated thousands of rows, anonymization pipeline.
