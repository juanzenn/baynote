# Agent notes (Baynote)

Workshop maintenance logger. **Product UI is Spanish**; **docs and ADRs are English**.

## Read before inventing seams

1. [`docs/patterns.md`](docs/patterns.md) — house style (copy, tenancy, actions/loaders, forms, money, loading).
2. [`docs/adr/`](docs/adr/) — Accepted and Deferred decisions. **Do not implement inventively against Deferred ADRs** (permissions #116, subscriptions #118, encryption #114).
3. [`docs/README.md`](docs/README.md) — docs index.

## Hard rules

- Domain data is **workshop-scoped** (`workshop_id`), not solo `user_id` as tenant.
- Mutations go through **server actions** with `requireWorkshop` / `requireWorkshopOwner` and Zod.
- Customer-facing money **folds markup and delivery** into item cost ([ADR 0002](docs/adr/0002-money-cents-and-markup.md)).
- Owner-only today: workshop settings, Pagos, liquidaciones, and team/invites ([ADR 0004](docs/adr/0004-data-access-architecture.md), [ADR 0008](docs/adr/0008-liquidations-resource.md)).
- Public share is **token-based** (`/t/[token]` jobs, `/t/l/[token]` liquidaciones), not member loaders ([ADR 0003](docs/adr/0003-public-job-share-and-client-quote.md), [ADR 0008](docs/adr/0008-liquidations-resource.md)).
- UI strings live in `src/lib/copy.ts`.
- PRs that close issues must put `Fixes #<n>` in the **body** (see `.cursor/rules/github-pr-issue-linking.mdc`).

## Out of scope unless asked

Drive-by refactors “to match patterns,” inventing subscription gates, encryption, or a full RBAC matrix.
