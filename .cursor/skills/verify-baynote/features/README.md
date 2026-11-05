# Baynote verification map

Maintained source for verifying user-facing Baynote behavior (Spanish UI). Read this index, then the matching feature file.

## Baseline preconditions

- Launch via `.cursor/skills/verify-baynote/bin/verify-baynote launch` on port **3100** (or `VERIFY_PORT`).
- `source "$STATE_DIR/launch.env"` so `VERIFY_BASE_URL`, `VERIFY_RUN_ID`, and `ARTIFACT_DIR` match that instance.
- Run `verify-baynote doctor` and require OK before driving.
- Prefer `E2E_EMAIL` + `E2E_PASSWORD` on a dedicated Supabase test project. Without them, sign-up creates `verify+<ts>@baynote.test` and needs confirm-email off.
- Never drive an instance you did not launch for this run (do not attach to a human's `:3000`).

## Driving conventions

- Start from doctor-passed baseline unless a feature lists extra preconditions.
- Prefer ARIA roles, accessible names, and `#id` fields from the app — not coordinates.
- Treat Spanish copy as literal (`Iniciar sesión`, `Clientes`, `Guardar cliente`).
- Browser actions: Playwright helpers or `cursor-ide-browser` with the same names.
- Full flow regression: `PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL="$VERIFY_BASE_URL" npm run test:e2e`.
- Restore or leave disposable customers/jobs; never delete proof under `artifacts/`.

## Proof and skip reporting

- Capture the user action and the resulting state (screenshot + ARIA).
- Mutation proof includes a second read-only view of the stored value.
- Record feature ID and entry point on every artifact.
- Unreachable path → fail with unmet precondition; do not claim another entry verified it.

## Feature entry contract

Each feature file: H1 + one paragraph, then exactly `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, `Gotchas`.

## Features

- [Sign in](./auth-sign-in.md) — session via sign-in or sign-up landing on **Inicio**.
- [Create customer](./create-customer.md) — add a cliente and reopen from the list.
- [Mechanic job flow](./mechanic-job-flow.md) — vehicles, job with part/labor/photo, complete, archive.
