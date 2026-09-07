---
title: Create and edit a basic maintenance record
milestone: M2 — Imagery
labels: mvp, priority:p1, type:feature, type:user-story, area:maintenance
---

## Why

Photos need a parent job. Imagery is priority two, so a thin record comes before parts/labor math.

See `docs/mvp-spec.md` (Status rules, Validation).

## User story

As a mechanic, I want to log a job on a vehicle with a title, date, kilometers, and description, and save it as a draft or mark it completed.

## Acceptance criteria

- [ ] Create from vehicle detail and from **Agregar trabajo** (vehicle picker required — there is no search)
- [ ] Required: vehicle, title, date (`DD/MM/YYYY` UI), km, description
- [ ] Optional: status, internal notes, customer-facing notes, next service date/km (fields can exist; upcoming logic is M3)
- [ ] Status default `draft`; UI labels Borrador / En curso / Completado / Cancelado
- [ ] Edit including completed records; status may move backward
- [ ] Draft records can be discarded (deleted) with confirmation (`Descartar borrador` or equivalent)
- [ ] Completed / cancelled / in-progress cannot be hard-deleted
- [ ] Record is scoped through the vehicle to the current user
- [ ] Form copy is Spanish (spec glossary)

## Technical notes

Parts, labor, and photos can be empty. Prefer a shared km-update helper (see `023-km-on-complete.md`) even if that issue lands later. Do not silently write a lower km onto the vehicle.

## Out of scope

Parts, labor, totals, timeline polish, photo lock (next issues).
