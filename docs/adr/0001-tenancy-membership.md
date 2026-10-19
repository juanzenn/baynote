# ADR 0001: Tenancy and membership

- **Status:** Accepted
- **Date:** 2026-09-19
- **Related:** [#89](https://github.com/juanzenn/baynote/issues/89) (done), [#116](https://github.com/juanzenn/baynote/issues/116) (permission matrix — ADR 0005)

## Context

Solo `user_id`-as-tenant worked for one mechanic. Real shops need multiple people under one workshop history without sharing a single login.

## Decision

1. A **workshop** (`workshops`) is the tenant boundary for customers, vehicles, jobs, parts, labor, photos, and workshop economics.
2. **Membership** (`workshop_members`) links auth users to a workshop with role `owner` | `administrator` | `member` (one owner per workshop; see ADR 0005).
3. Domain rows carry `workshop_id` and are authorized via RLS helpers (`is_workshop_member` / `is_workshop_owner` in `db/extras.sql`) plus app checks.
4. Sign-up creates a solo workshop + owner membership; invite flows join an existing workshop without creating a second tenant.
5. Storage paths are prefixed by `{workshop_id}/` under the `workshop-media` bucket.

## Consequences

- Agents and humans must not reintroduce per-user ownership as the workshop boundary.
- `user_id` remains legitimate on membership / invite / profile edges only.
- What each role may do is decided in ADR 0005 / #116, not here.
- Evidence: `db/schema.ts`, `src/lib/workshop.ts`, `src/lib/actions/team.ts`, `src/lib/actions/invite.ts`.
