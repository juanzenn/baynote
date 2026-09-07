---
title: Add, replace, or remove a vehicle cover photo
milestone: M2 — Imagery
labels: mvp, priority:p1, type:feature, type:user-story, area:photos, area:vehicles
---

## Why

Vehicles may have a portrait. This is separate from job before/after photos.

See `docs/mvp-spec.md` (Photos, Data model).

## User story

As a mechanic, I want to put a photo on a vehicle so I can recognize the car on the vehicle page.

## Acceptance criteria

- [ ] Optional cover photo on add/edit vehicle and vehicle detail
- [ ] Uses the client image pipeline (HEIC + compress)
- [ ] Stored at `/{user_id}/vehicles/{vehicle_id}/cover`
- [ ] Path saved on `vehicles.cover_image_path`
- [ ] Replace replaces the file; remove clears the path and storage object
- [ ] RLS: only the owning user can read/write that prefix
- [ ] Broken/missing files fail with an upload error, not a silent save

## Out of scope

Multiple vehicle gallery images, AI make/model detection.
