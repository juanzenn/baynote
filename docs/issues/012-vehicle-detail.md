---
title: Vehicle detail page (central record)
milestone: M1 — Customers & vehicles
labels: mvp, priority:p0, type:feature, type:user-story, area:vehicles
---

## Why

The vehicle page is the notebook page for that car. Jobs and photos will attach here next.

See `docs/mvp-spec.md`.

## User story

As a mechanic, I want to open a vehicle and see who owns it, current km, and a place to add work later.

## Acceptance criteria

- [ ] Shows identity (year make model, nickname if any, plate/VIN if any)
- [ ] Shows customer name linking back to the customer
- [ ] Shows current km
- [ ] **Add maintenance record** button (can target a placeholder route until M2)
- [ ] Last service / upcoming / total cost / timeline: empty states until M3 — do not fake jobs
- [ ] Edit vehicle and archive vehicle reachable from this page
- [ ] Comfortable on phone-width screens

## Out of scope

Timeline contents, photo gallery, cost summary (those issues come after).
