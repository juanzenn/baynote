# ADR 0002: Money — cents, markup, and client presentation

- **Status:** Accepted
- **Date:** 2026-09-19
- **Related:** Money / quote / public share issues (#84–#88 and successors)

## Context

Workshop money mixes unit cost, per-line markup, delivery, and labor rates. Floating-point dollars and “show the markup as a separate line to the customer” both cause trust and rounding bugs.

## Decision

1. Store and compute money as **integer cents**; store markup as **basis points (bps)**. Parse UI dollar/percent strings via `src/lib/money.ts` (`dollarsToCents`, `percentToBps`, etc.).
2. Line math lives in `src/lib/calculations/` (e.g. `partLineCents`, `laborLineCents`, summary helpers) using half-up integer division — not ad-hoc floats in components.
3. **Mechanic / internal** views may show cost, markup, and delivery distinctly as needed for the shop.
4. **Customer-facing quote** (`buildClientQuote` in `src/lib/calculations/client-quote.ts`) **folds markup and delivery into each part’s item cost**. Do not expose a separate workshop “recargo” or “entrega” line to the customer. Totals still include both.
5. Public share and print/PDF quote reuse the client quote presentation.

## Consequences

- New money fields should be `*_cents` or `*_bps` in the schema.
- Display helper duplication (`formatUsd` copies) is patterns debt, not a change to this decision.
- Changing public vs mechanic presentation is a product decision — update this ADR if superseded.
- Evidence: `src/lib/money.ts`, `src/lib/calculations/*`, `tests/unit/client-quote.test.ts`.
