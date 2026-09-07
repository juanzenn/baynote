---
title: Upload before / during / after / general photos on a job
milestone: M2 — Imagery
labels: mvp, priority:p1, type:feature, type:user-story, area:photos, area:maintenance
---

## Why

Visual documentation is the second-priority product slice.

See `docs/mvp-spec.md` (Photos).

## User story

As a mechanic, I want to attach before-and-after photos to a job (and during/general if needed) with optional captions.

## Acceptance criteria

- [ ] On a draft or in-progress record, add one or more photos
- [ ] Each photo has type: before, during, after, general
- [ ] UI groups labeled Antes / Durante / Después / General; emphasize Antes and Después
- [ ] Optional caption
- [ ] Client pipeline (HEIC, compress, preview) is required
- [ ] Signed upload (or equivalent) to Supabase Storage, then a `photos` row
- [ ] Path: `/{user_id}/vehicles/{vehicle_id}/records/{record_id}/{type}/`
- [ ] Max 20 photos per record
- [ ] Upload failure shows an error; partial success is obvious
- [ ] Metadata: type, caption, file path, created at, record id (thumbnail path optional)

## Out of scope

Photo lock rules (next issue), vehicle cover, image search.
