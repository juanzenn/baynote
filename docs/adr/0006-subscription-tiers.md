# ADR 0006: Subscription models and tiers

- **Status:** Deferred
- **Date:** 2026-09-19
- **Related:** [#118](https://github.com/juanzenn/baynote/issues/118)

## Context

Feature surface (seats, accounting, inventory, encryption, shares) will grow without a packaging boundary unless tiers are defined.

## Decision

**Not decided in this ADR.** Product workshop is tracked in #118.

Until #118 is accepted:

- Do **not** implement Stripe/checkout, hard entitlement gates, or tier-named feature flags inventively.
- Do not assume every future module is free for every workshop forever — but also do not invent limits in code without a decision.

## Consequences

- Billing provider choice and seat/storage limits wait on #118.
- When tiers are approved, replace this stub with an Accepted product ADR and annotate backlog issues with target tier.
