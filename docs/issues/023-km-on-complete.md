---
title: Completing a job updates vehicle km if the new km is higher
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, area:vehicles, area:maintenance
---

## Why

We only trust km when another job is written, and km should not go backwards.

See `docs/mvp-spec.md` (Updating vehicle km).

## User story

As a mechanic, when I complete a job with a higher odometer reading, I want the vehicle’s current km to match that job.

## Acceptance criteria

- [ ] On transition to `completed` (and when saving an already-completed record), if record km ≥ vehicle `current_km`, update vehicle km
- [ ] If record km < vehicle km, do **not** update; show a validation warning
- [ ] Shared helper, covered by unit tests (`024-unit-tests.md`)
- [ ] Editing a draft does not move vehicle km until completion

## Out of scope

Manual “update km” independent of jobs can exist on vehicle edit; that is already the edit-vehicle form. This issue is specifically the job-completion rule.
