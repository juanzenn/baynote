---
title: Photo gallery and lock photos on completed jobs
milestone: M2 — Imagery
labels: mvp, priority:p1, type:feature, type:user-story, area:photos
---

## Why

Drafts are messy; completed jobs are “almost locked.” Photos can be removed only while the job is still open.

See `docs/mvp-spec.md` (Status rules, Photos).

## User story

As a mechanic, I want to review photos in a gallery on the job, remove mistakes from drafts, and know I cannot rip photos off a completed record.

## Acceptance criteria

- [ ] Gallery on the record, grouped by type (Antes / Durante / Después / General)
- [ ] Thumbnails; tap/click for a larger view
- [ ] Draft + in progress: add and remove photos (remove deletes storage object + row)
- [ ] Completed + cancelled: photos are read-only (no add, no remove)
- [ ] Moving status back to draft or in progress unlocks photos again
- [ ] Photo count is visible on the record

## Out of scope

Customer-facing public gallery, watermarks, EXIF stripping beyond what the compressor does.
