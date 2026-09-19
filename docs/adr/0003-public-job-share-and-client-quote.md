# ADR 0003: Public job share and PDF quote

- **Status:** Accepted
- **Date:** 2026-09-19
- **Related:** Public share / PDF quote work; ADR 0002 (client quote)

## Context

Shops need to show a customer a job quote without creating a customer login or exposing workshop internals (unit costs, markup bps, member-only notes beyond what product allows).

## Decision

1. Public access is via an **opaque share token** route: `/t/[token]` (`src/app/t/[token]/`).
2. Data is loaded through the **public/token path** (`src/lib/public-job.ts` — RPC / anon-capable read), not the member session loaders.
3. Presentation is the **client quote** (ADR 0002): markup and delivery folded into item cost; no separate workshop upcharge or entrega line.
4. “PDF” is **browser print / save-as-PDF** (`print-quote-actions` + print CSS), not a separate PDF generation service in v1.
5. Middleware allows `/t/*` without an authenticated workshop session (`src/lib/supabase/proxy.ts`).

## Consequences

- Do not wire public pages through `requireWorkshop` or cookie-scoped member queries.
- Expanding what the public token may see (photos, owner notes, etc.) is a product change — document here when it shifts.
- Evidence: `src/lib/public-job.ts`, `src/app/t/[token]/`, `src/components/print-quote-actions.tsx`, `src/components/client-quote-summary.tsx`.
