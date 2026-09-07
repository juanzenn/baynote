---
title: App shell, navigation, and rustic workshop theme
milestone: Foundation
labels: mvp, priority:p0, type:feature, area:foundation, area:ui
---

## Why

Baynote should look like a workshop notebook from the first authenticated screen: efficient, warm, not distressed.

See `docs/mvp-spec.md` (Information architecture, Stack).

## User story

As a mechanic, I want a clear desktop and phone layout with the main sections so I can move between customers, vehicles, a new job, and settings.

## Acceptance criteria

- [ ] Authenticated layout with nav: Dashboard, Customers, Vehicles, Add maintenance record, Settings
- [ ] Dashboard and Add-record can be placeholders until those milestones
- [ ] Light rustic theme: warm off-white, olive / brown / charcoal
- [ ] Display font for headings; monospace for km, part numbers, money
- [ ] No dark mode
- [ ] Usable on a phone-width viewport (nav may collapse)
- [ ] Rounded, slightly rugged cards; subtle borders — not handwritten/grunge

## Technical notes

shadcn/ui for building blocks; customize tokens, do not fork a distressed aesthetic.

## Out of scope

Dashboard widgets, search bar, command palette.
