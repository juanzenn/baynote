# ADR 001: Workshop Data Cache for Supabase reads

- **Status:** Accepted
- **Date:** 2026-09-10

## Context

Baynote’s App Router pages are `force-dynamic` and load workshop data from Supabase (PostgREST + Storage) on the server. Soft navigation is already smoothed by the Client Router Cache (`experimental.staleTimes`). Server renders (hard refresh, cold load, expired router entry, post-mutation refresh) still paid full Supabase round-trips per getter.

We need a rule so every workshop **read** avoids hitting Supabase unless the cached entry is missing, stale, or invalidated—without using the service role or a separate Redis layer for MVP.

## Decision

1. **Every workshop read getter** that talks to Supabase (Postgres rows or Storage signed URLs attached to those reads) MUST go through user-scoped Next.js Data Cache (`unstable_cache` via `withWorkshopCache` in `src/lib/workshop-cache.ts`).
2. **Cache keys** always include `userId` (and resource ids / list filters). **Tags** are per-tenant scopes: `profile`, `customers`, `vehicles`, `records`, `dashboard` (`src/lib/cache-tags.ts`).
3. **TTL** is `WORKSHOP_CACHE_REVALIDATE_SECONDS` (180), aligned with Router Cache stale time. Time-based revalidation is a safety net; writes use `updateTag` for read-your-writes.
4. **Auth is not Data-Cached across requests.** Middleware and `getAuthContext()` still validate the session cookie on each server render. Only the data-plane payload is cached.
5. **Mutations always write through to Supabase**, then `invalidateWorkshopCache` + `revalidatePath` as needed. Cross-device soft-nav notify / realtime is explicitly out of scope for now.

## Consequences

- Hard refresh after another device’s write sees fresh data once tags invalidate (no wait for TTL).
- Soft nav within Router Cache window may still show a previous RSC payload until stale or refresh—that is intentional and separate from Data Cache.
- New read getters must use `getAuthContext` → `withWorkshopCache` → `createAuthedClient`; skipping the cache is a bug relative to this ADR.
- Tag discipline on every Server Action is mandatory; missing a tag causes up to ~3 minutes of stale reads on the next server hit.
- Signed media URLs are cached with the same 180s TTL while signed for 1h, so Storage is not hit on every RSC.

## Related

- `src/lib/workshop-cache.ts`, `src/lib/cache-tags.ts`, `src/lib/supabase/authed.ts`
- Client Router Cache: `next.config.ts` → `experimental.staleTimes`
