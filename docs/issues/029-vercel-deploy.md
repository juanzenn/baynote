---
title: Vercel production deploy
milestone: M4 — Dashboard & polish
labels: mvp, priority:p3, type:docs, area:foundation
---

## Why

Public repo + Vercel is the intended host. Domain `baynote.juanalvarez.dev` is likely but not registered yet.

See `docs/mvp-spec.md` (Deployment notes).

## User story

As Juan, I want Baynote deployable on Vercel with Supabase env vars so a friend can use it and the portfolio can link it.

## Acceptance criteria

- [ ] Vercel project pointed at this repo
- [ ] Env vars documented: Supabase URL, anon key, any server secrets
- [ ] Production auth redirect URLs set in Supabase
- [ ] Storage CORS / public vs signed URLs work in production
- [ ] README has deploy notes
- [ ] Custom domain can wait; Vercel URL is enough until DNS exists

## Out of scope

Preview-deploy seed data, multi-region, self-hosting.
