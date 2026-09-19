# Baynote house patterns

Living guide for humans and agents. Product-load-bearing decisions live in [`adr/`](./adr/). The #120 findings dump is [`patterns-audit.md`](./patterns-audit.md) (fold Known debt here before closing that issue).

## Product UI vs docs

- **UI copy:** Spanish (Venezuela), centralized in `src/lib/copy.ts`. Do not hardcode user-facing Spanish in components.
- **Repo docs / ADRs / comments aimed at contributors:** English.

## Tenancy and data access

- Domain data is scoped by **`workshop_id`**. Membership rows may use `user_id`.
- Mutations: server actions after `requireWorkshop()` or `requireWorkshopOwner()` (`src/lib/workshop.ts`).
- Reads: RSC + `src/lib/*` loaders with explicit `.eq("workshop_id", …)` plus RLS.
- Three access modes: **member session**, **owner action**, **public token** — see [ADR 0004](./adr/0004-data-access-architecture.md) and [ADR 0003](./adr/0003-public-job-share-and-client-quote.md).
- Do not invent permissions against Deferred [ADR 0005](./adr/0005-permission-matrix.md) / #116. Obey v0 owner-only: workshop settings + team/invites.

## Money

- Integer **cents** and **bps**; parse/format via `src/lib/money.ts`; math in `src/lib/calculations/`.
- Customer-facing quote folds markup into item cost — [ADR 0002](./adr/0002-money-cents-and-markup.md).

## Server actions vs loaders

- **Loaders read, actions write.**
- Actions: Zod `safeParse`, return `{ error }` or success payload / redirect — do not throw for expected validation failures.
- Loaders: throw unexpected DB errors into the nearest error boundary (`PageError` under `(app)`).

## Forms and navigation

- React Hook Form + Zod resolver + sonner toasts for in-page flows.
- Full-page forms for entity create/edit (Sheet exists in `ui/` but is not a product pattern yet).
- **Settings (`/ajustes`):** numbered stacked sections — intentional IA.

## Loading, empty, error

- Prefer route-level skeletons (`loading.tsx` + `src/components/skeletons.tsx`).
- Lists: `EmptyState` + `copy.empty.*`.
- Pending submit buttons: show `copy.common.loading` when disabled/pending.

## Page shapes

- **Entity detail** (customer, vehicle): `BackLink`, `StatStrip`, cards.
- **Work hub** (job): sectioned parts / labor / photos — not the same as entity detail.

## Media

- Process images on the client (`src/lib/images/process.ts`), upload via server actions to `workshop-media` under `{workshop_id}/…`.
- Sign URLs in loaders for display.

## Tests

- Prefer Vitest for schemas and pure calculations.
- One Playwright happy path exists; expand e2e when a critical flow regresses — do not flood the board with coverage tickets by default.

## Deferred product decisions

Do not implement inventively:

| Topic | Stub | Issue |
| --- | --- | --- |
| Full permission matrix | [ADR 0005](./adr/0005-permission-matrix.md) | #116 |
| Subscriptions / tiers | [ADR 0006](./adr/0006-subscription-tiers.md) | #118 |
| Encryption at rest | [ADR 0007](./adr/0007-encryption-at-rest.md) | #114 |

## Known debt

(From #120 audit — track here; no dumping-ground issues.)

- Share a workshop helper for RSC loaders instead of duplicating `lookupWorkshopId`.
- Unify money display (`formatUsdCents` from `src/lib/money.ts`).
- Mutation UX: redirect vs toast — pick one lane when touching a form family.
- Align `PageError` / drop unused `PageLoading`; pending copy on labor/parts save buttons.
- Optional: dedicated `loading.tsx` for auth and `vehiculos/nuevo`.
- Tests thin on actions, invite RPC, `public-job`, owner gates.
