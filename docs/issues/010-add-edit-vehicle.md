---
title: Add and edit a vehicle on a customer
milestone: M1 — Customers & vehicles
labels: mvp, priority:p0, type:feature, type:user-story, area:vehicles
---

## Why

A customer may have several vehicles. This is the other half of the #1 milestone.

See `docs/mvp-spec.md` (Validation, Locale).

## User story

As a mechanic, I want to add one or more vehicles to a customer with make, model, year, and current kilometers.

## Acceptance criteria

- [ ] Add vehicle from the customer page
- [ ] Edit vehicle
- [ ] Required: make, model, year (1950–current year + 1), current km (≥ 0 integer)
- [ ] Optional: placa, VIN, color, fuel type, transmission, nickname, notes
- [ ] Cover photo field is **not** required here (M2)
- [ ] km labeled as km / Kilometraje, not miles; dates `DD/MM/YYYY` if any date is shown
- [ ] Placa and VIN unique per user when provided
- [ ] Vehicle list exists (global Vehículos nav + on customer)
- [ ] Field labels are Spanish (glossary in the spec)
- [ ] No transfer-to-another-customer action
- [ ] No search UI

## Technical notes

Fuel and transmission use the closed enums in the spec.

## Out of scope

Vehicle cover photo, jobs, mileage-from-job updates.
