# Playwright e2e

Core mechanic flow: sign in (or sign up), create a customer, add two vehicles, log a job with one part, one labor line, and one photo, complete it, confirm the vehicle timeline / km, then archive the customer and reach history via **Ver archivados**.

Assertions use Spanish UI copy (`Clientes`, `Agregar trabajo`, etc.). Search and in-app contact are out of MVP — not tested.

## Strategy

Use a **dedicated Supabase project** (or a throwaway Auth user in a shared project). Do not run these against a friend’s live workshop.

- Local: app loads `.env.local` as usual (`NEXT_PUBLIC_SUPABASE_*`). Prefer **Confirm email** off so sign-up creates a session.
- Optional fixed login: `E2E_EMAIL` + `E2E_PASSWORD` (existing user).
- Without those, each run signs up `e2e+<timestamp>@baynote.test`.
- `SUPABASE_SERVICE_ROLE_KEY` is **never** passed into the browser or Playwright `use` config. Seed scripts may use it in Node only.

## Run

```bash
npx playwright install chromium   # once
npm run test:e2e
# or against an already-running server:
PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
```

CI: one Chromium browser is enough. Wire secrets for a test project when you enable the job.
