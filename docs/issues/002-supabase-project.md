---
title: Wire Supabase Auth, Postgres, Storage, and RLS
milestone: Foundation
labels: mvp, priority:p0, type:deps, area:auth, area:foundation
---

## Why

The MVP uses real Supabase from day one: password auth, Postgres, image storage, and row-level security. No mock auth and no local-only fake backend.

See `docs/mvp-spec.md` (Security, Stack).

## User story

As a mechanic, I want my workshop data and photos stored in a real account-backed backend so another mechanic cannot see my customers.

## Acceptance criteria

- [ ] Supabase project documented (URL, anon key, service role **server-only**)
- [ ] `.env.example` lists every required variable; `.env*` secrets are gitignored
- [ ] `@supabase/supabase-js` and `@supabase/ssr` installed (npm)
- [ ] Browser and server clients exist (`lib/supabase/...`)
- [ ] Auth method is **email + password only** (no magic links, no OAuth in MVP)
- [ ] Storage buckets planned for vehicle covers and record photos
- [ ] RLS enabled on all public tables we own; policies: a user only accesses their own rows
- [ ] CRUD does **not** use the service-role key
- [ ] Service role used only for migrations / admin

## Technical notes

Storage prefixes (create buckets/policies in this issue or with #013/#014; policies must be ready before uploads):

```text
/{user_id}/vehicles/{vehicle_id}/cover
/{user_id}/vehicles/{vehicle_id}/records/{record_id}/{before|during|after|general}/
```

Password hashing and sessions are Supabase Auth’s job.

## Out of scope

Magic links, social login, staff invites, owner accounts.
