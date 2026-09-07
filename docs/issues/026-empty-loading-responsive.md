---
title: Empty, loading, and error states plus responsive pass
milestone: M4 — Dashboard & polish
labels: mvp, priority:p3, type:feature, area:foundation
---

## Why

A notebook with no customers yet should not look broken. Phone in the bay is a real device.

See `docs/mvp-spec.md` (Stack).

## User story

As a mechanic on a phone, I want the app to load, fail, and sit empty without feeling unfinished.

## Acceptance criteria

- [ ] Empty, loading, and error copy is Spanish
- [ ] Empty states for customers, vehicles, records, photos, dashboard
- [ ] Loading states on list and detail fetches
- [ ] Form and upload errors are visible and recoverable
- [ ] Desktop and ~390px phone layouts both usable for: sign in, customer create, vehicle create, record + photos
- [ ] Primary actions reachable with one hand on vehicle detail (add job)

## Out of scope

Tablet-specific layout, offline banners.
