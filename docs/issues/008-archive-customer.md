---
title: Archive a customer (no hard delete)
milestone: M1 — Customers & vehicles
labels: mvp, priority:p0, type:feature, type:user-story, area:customers
---

## Why

Historical jobs must survive. Archive replaces delete.

See `docs/mvp-spec.md` (Archive, Status rules).

## User story

As a mechanic, I want to archive a customer I no longer work with without losing their vehicles or past jobs.

## Acceptance criteria

- [ ] Archive action on customer detail (confirm dialog, **Archivar**)
- [ ] Archived customers are hidden from the default customers list
- [ ] There is a way to view archived customers (filter or toggle — not search; e.g. **Ver archivados**)
- [ ] Archived customer stays linked to vehicles and records
- [ ] No hard-delete control
- [ ] Unarchive is allowed (**Restaurar** or equivalent)

## Out of scope

GDPR-style wipe, cascade delete, transfers.
