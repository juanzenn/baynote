# ADR 0005: Permission matrix (owner / member)

- **Status:** Deferred
- **Date:** 2026-09-19
- **Related:** [#116](https://github.com/juanzenn/baynote/issues/116), ADR 0004 (v0 owner gates)

## Context

Multi-user workshops need an explicit allow/deny matrix beyond the thin owner-only surfaces already shipped (settings, team/invites).

## Decision

**Not decided in this ADR.** Product workshop is tracked in #116.

Until #116 is accepted:

- Do **not** invent a full RBAC suite, new roles, or per-resource ACLs.
- Obey ADR 0004’s v0 owner-only list and default member access for domain data.

## Consequences

- Implementation tickets for fine-grained authz wait on #116.
- When #116 produces a matrix, supersede or replace this stub with an Accepted ADR and update ADR 0004 if needed.
