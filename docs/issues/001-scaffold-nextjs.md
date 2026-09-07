---
title: Scaffold Next.js with TypeScript, Tailwind, shadcn/ui (npm)
milestone: Foundation
labels: mvp, priority:p0, type:deps, area:foundation
---

## Why

Baynote needs a real app shell before customers or photos. This issue installs the frontend baseline the rest of the MVP hangs off.

See `docs/mvp-spec.md`.

## User story

As a mechanic (and as a developer), I want a running Baynote web app with the workshop visual language so later features land in a product, not a blank repo.

## Packages to install (npm, not pnpm)

Pin current stable versions at install time:

- `next`, `react`, `react-dom`
- `typescript`, `@types/node`, `@types/react`, `@types/react-dom`
- Tailwind CSS v4 (or whatever `create-next-app` + shadcn currently expect)
- shadcn/ui primitives as we need them (start with button, input, label, card, dialog, dropdown-menu, tabs, table, sonner/toast, alert-dialog, form, calendar, popover, select, textarea, badge, separator)
- `lucide-react`
- `class-variance-authority`, `clsx`, `tailwind-merge`

Do **not** install pnpm-only tooling. Use `npm`.

## Acceptance criteria

- [ ] App created with Next.js **App Router** + TypeScript
- [ ] `npm run dev` starts locally
- [ ] Tailwind and shadcn/ui are wired
- [ ] Path aliases (`@/`) work
- [ ] README has run instructions (`npm install`, `npm run dev`)
- [ ] No Pages Router
- [ ] Root layout can set `<html lang="es">` (copy lands in the app-shell issue)

## Technical notes

- Suggested tree from the stack doc: `app/`, `components/`, `lib/`, `db/`, `tests/`
- Light theme only. No dark-mode tokens in MVP.

## Out of scope

Auth, database, real pages of the product.
