---
title: Vehicle work-history timeline
milestone: M3 — Work history & pricing
labels: mvp, priority:p2, type:feature, type:user-story, area:maintenance, area:vehicles
---

## Why

The notebook’s payoff is the car’s history. All statuses belong on the timeline; money only from completed jobs.

See `docs/mvp-spec.md` (Status rules).

## User story

As a mechanic, I want to open a vehicle and scroll its jobs from newest to oldest, including drafts and cancelled work.

## Acceptance criteria

- [ ] Timeline on vehicle detail, reverse chronological (date, then created at)
- [ ] Each item: title, date (`DD/MM/YYYY`), km, status, total cost, photo count, short description
- [ ] Draft / in progress / cancelled still appear, clearly labeled
- [ ] Total cost on an item is `$0.00` until parts/labor exist; only completed jobs should *feel* like billed work (show `$0.00` or “—” for non-completed — pick one and use it consistently; completed uses computed total)
- [ ] Selecting an item opens the full record
- [ ] Empty state when the vehicle has no jobs

## Out of scope

Search, filters, print/PDF.
