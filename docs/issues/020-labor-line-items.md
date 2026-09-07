---
title: Add labor line items on a job
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, type:user-story, area:money, area:maintenance
---

## Why

Labor is separate from parts. No technician column. Default $/hour comes from Settings.

See `docs/mvp-spec.md` (Labor).

## User story

As a mechanic, I want to add labor time and rate on a job and see the line total.

## Acceptance criteria

- [ ] Add / edit / remove multiple labor entries
- [ ] Fields: description (required), duration (hours and/or minutes, stored as `duration_minutes` > 0), hourly rate ≥ 0, notes
- [ ] New lines default hourly rate from Settings
- [ ] Rate stored as integer cents; line total `round_half_up(minutes × rate_cents / 60)`
- [ ] **No technician field**
- [ ] Duration cannot be negative
- [ ] Section labeled **Mano de obra**

## Out of scope

Clock-in/out, staff users, job costing reports.
