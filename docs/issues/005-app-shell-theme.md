---
title: App shell, navigation, and rustic workshop theme
milestone: Foundation
labels: mvp, priority:p0, type:feature, area:foundation, area:ui
---

## Why

Baynote should look like a workshop notebook from the first authenticated screen: efficient, warm, not distressed.

See `docs/mvp-spec.md` (Information architecture, Stack).

## User story

As a mechanic, I want a clear desktop and phone layout in Spanish so I can move between clientes, vehículos, a new job, and ajustes.

## Acceptance criteria

- [ ] `<html lang="es">`
- [ ] Authenticated layout with Spanish nav: Inicio, Clientes, Vehículos, Agregar trabajo, Ajustes (glossary in `docs/mvp-spec.md`)
- [ ] All chrome copy (nav, buttons, empty placeholders) is Spanish; no English leftovers in the shell
- [ ] Dashboard and Agregar trabajo can be placeholders until those milestones
- [ ] Light rustic theme: warm off-white, olive / brown / charcoal
- [ ] Display font for headings; monospace for km, part numbers, money
- [ ] No dark mode
- [ ] No language switcher
- [ ] Usable on a phone-width viewport (nav may collapse)
- [ ] Rounded, slightly rugged cards; subtle borders — not handwritten/grunge

## Technical notes

shadcn/ui for building blocks; customize tokens, do not fork a distressed aesthetic.

Put UI strings in a single Spanish copy module (or equivalent) so later screens reuse Inicio / Clientes / Archivar / etc.

## Out of scope

Dashboard widgets, search bar, command palette, English catalog, `next-intl`.
