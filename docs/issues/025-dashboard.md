---
title: Dashboard overview (ship last)
milestone: M4 — Dashboard & polish
labels: mvp, priority:p3, type:feature, type:user-story, area:dashboard
---

## Why

The dashboard is a read model over data we already have. It ships last on purpose.

See `docs/mvp-spec.md` (Build order).

## User story

As a mechanic, I want a home screen with counts, upcoming service, recent completed work, and shortcuts to add a customer or a job.

## Acceptance criteria

- [ ] Cards: total customers (active), total vehicles (active), this month’s **completed** records, upcoming service count — Spanish labels (`Clientes`, `Vehículos`, `Trabajos este mes`, `Próximo servicio`)
- [ ] Recent activity list (completed jobs): title, vehicle, customer, date, total
- [ ] Quick action: add customer (`Agregar cliente`)
- [ ] Quick action: add maintenance record (`Agregar trabajo`)
- [ ] Uses the same upcoming helper as vehicle detail
- [ ] Empty workshop still looks intentional (zeros + empty recent list)
- [ ] Nav **Inicio** item routes here

## Out of scope

Charts, revenue reports, search, calendar.
