---
title: Client image pipeline (HEIC, compress, validate)
milestone: M2 — Imagery
labels: mvp, priority:p1, type:deps, type:feature, area:photos
---

## Why

The mechanic shoots with an iPhone. HEIC must work. Large originals must be compressed in the browser before Supabase Storage.

See `docs/mvp-spec.md` (Photos).

## User story

As a mechanic, I want to pick photos from my iPhone and have them accept, shrink, and reject bad files before they upload.

## Acceptance criteria

- [ ] Accept `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif`
- [ ] Convert HEIC/HEIF → JPEG on the client
- [ ] Compress: max edge 2000px, target ≤ 2MB
- [ ] Reject non-images with a visible error
- [ ] Show a preview of the processed image before confirming upload
- [ ] Shared helper used by vehicle cover and record photos
- [ ] npm dependencies documented in the PR

## Technical notes

Keep this library-agnostic in the spec; pick a small, maintained HEIC + compress approach. Do the work on the client, not in an Edge function, for MVP.

## Out of scope

Server-side image magick, video, PDF invoices.
