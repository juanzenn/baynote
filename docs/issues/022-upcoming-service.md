---
title: Next service date/km and upcoming indicators
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, type:user-story, area:maintenance, area:vehicles
---

## Why

Upcoming work is date **or** kilometers, from the latest completed job. We do not estimate km between visits.

See `docs/mvp-spec.md` (Upcoming service).

## User story

As a mechanic, I want to record when a car is due back (date and/or km) and see which vehicles are upcoming.

## Acceptance criteria

- [ ] Record can store next service date and/or next service km
- [ ] Vehicle upcoming is derived from the latest **completed** record that has next-service data
- [ ] Due if date ≤ today + 30 days **or** `current_km >= next_service_km - 500`
- [ ] Vehicle detail shows upcoming copy when due/known
- [ ] Dashboard can consume the same helper later; export a pure function now
- [ ] No standalone reminder entity

## Out of scope

SMS reminders, calendar sync, predicted km from average daily use.
