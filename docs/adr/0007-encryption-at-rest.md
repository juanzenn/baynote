# ADR 0007: Encryption at rest for sensitive fields

- **Status:** Deferred
- **Date:** 2026-09-19
- **Related:** [#114](https://github.com/juanzenn/baynote/issues/114)

## Context

Production DB contents (customer PII, financial fields, notes) are readable in plaintext to anyone with direct database access. Product may want application-level / column encryption with keys outside the DB.

## Decision

**Not decided in this ADR.** Threat model, field inventory, and key management are tracked in #114.

Until #114 is accepted:

- Do **not** ship half-measure “encryption” (e.g. claiming storage ACL privacy as encryption-at-rest).
- Do not invent client-only / zero-knowledge crypto that breaks server features unless product explicitly chooses that in #114.

## Consequences

- Search, unique constraints, RLS, backups, and migrations impact must be planned in #114 before implementation issues.
- When #114 decides, replace this stub with an Accepted ADR and thin vertical-slice tickets.
