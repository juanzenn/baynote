---
title: Sign up, sign in, and session-gated app (password)
milestone: Foundation
labels: mvp, priority:p0, type:feature, area:auth
---

## Why

Even with one mechanic at first, every row is user-scoped. Auth is the tenancy boundary.

See `docs/mvp-spec.md` (Locked decisions, Security).

## User story

As a mechanic, I want to create an account with email and password and only see my own workshop after I sign in.

## Acceptance criteria

- [ ] Sign-up page in Spanish: email, contraseña, confirmar contraseña (`Crear cuenta`)
- [ ] Sign-in page in Spanish: email, contraseña (`Iniciar sesión`)
- [ ] No magic-link UI or copy
- [ ] On sign-up, create a `profiles` row for the auth user
- [ ] Unauthenticated users cannot open dashboard / customers / vehicles / settings
- [ ] Sign out from Settings (or header)
- [ ] Zod validates email/password on client and server
- [ ] Auth errors are readable (wrong password, duplicate email)

## Technical notes

Use `@supabase/ssr` cookie session in Next.js App Router.

Default landing: signed-out → sign in; signed-in → customers list until Dashboard exists, then dashboard.

## Out of scope

OAuth, magic links, password reset polish can be a follow-up if Supabase’s built-in reset is trivial — forgot-password is allowed if it is the stock Supabase email flow, but do not build a custom mailer.
