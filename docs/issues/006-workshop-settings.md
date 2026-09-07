---
title: Settings — workshop name, parts markup, labor rate, password
milestone: Foundation
labels: mvp, priority:p0, type:feature, type:user-story, area:settings
---

## Why

Markup and default labor rate are workshop-wide, not per line-item fields. They must exist before pricing work in M3. Workshop name is identity.

See `docs/mvp-spec.md` (Settings, Parts markup, Labor).

## User story

As a mechanic, I want to name my workshop, set a parts markup, set my default hourly labor rate, and change my password.

## Acceptance criteria

- [ ] Settings page (`Ajustes`) fields in Spanish: nombre del taller, recargo de repuestos (%), tarifa por hora, cambiar contraseña
- [ ] Markup stored as integer basis points; UI shows percent
- [ ] Labor rate stored as integer cents; UI shows dollars
- [ ] No currency, km/miles, or language switcher
- [ ] Password change via Supabase `updateUser`
- [ ] Zod + React Hook Form; server action re-validates
- [ ] Sign out (`Cerrar sesión`) lives here (or is linked from here)

## Technical notes

`profiles.workshop_name`, `profiles.parts_markup_bps`, `profiles.default_labor_rate_cents`.

Defaults: empty/placeholder name, `0` bps markup, a sensible labor default (e.g. 0 until they set it — do not invent a US shop rate).

## Out of scope

Taxes, discounts, multiple locations, staff, locale or language switchers.
