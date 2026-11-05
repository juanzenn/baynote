---
name: verify-baynote
description: Drive the Baynote workshop web UI (Spanish) the way a mechanic would — launch a disposable Next.js instance, doctor it, exercise mapped features via Playwright, and keep proof artifacts. Use when proving a UI change, checking a journey still works, or when an agent needs scripted control of Baynote.
---

# Verify Baynote (web UI)

Baynote is a Next.js + Supabase workshop maintenance logger. Product UI is **Spanish**. Agents read this cold: follow Launch → Doctor → Drive → Evidence → Cleanup in order.

## Launch

From the repo root:

```bash
chmod +x .cursor/skills/verify-baynote/bin/verify-baynote
export VERIFY_RUN_ID="v-$(date +%Y%m%d-%H%M%S)"
.cursor/skills/verify-baynote/bin/verify-baynote launch
# launch prints STATE_DIR / ARTIFACT_DIR / VERIFY_BASE_URL and writes launch.env:
source "$STATE_DIR/launch.env"
```

- Default listen port is **3100** (`VERIFY_PORT`) so a human's `:3000` session is not shared or corrupted.
- Launch uses `nohup` so the Next process survives the launching shell exiting (common when an agent runs helpers across tool calls). Still call `cleanup` when done.
- First-time drive needs Chromium: `npx playwright install chromium`.
- Requires a filled `.env` (Supabase URL, anon key, `DATABASE_URL`). Run `verify-baynote env` to see set/MISSING without printing secrets.
- Ready means `GET /iniciar-sesion` returns 200 **and** the HTML contains `Iniciar sesión` (usable auth page), not merely that a process accepts TCP.
- Schema must already be pushed (`npm run db:push`) on that Supabase project. This skill does not migrate production data.
- **Isolation limit:** Auth and workshop rows live in the shared Supabase project in `.env`. Prefer a dedicated test project or `E2E_EMAIL` / `E2E_PASSWORD`. Never drive the user's already-open browser profile. Do not run two verify launches against the same auth user concurrently.

Teardown: `VERIFY_RUN_ID=… .cursor/skills/verify-baynote/bin/verify-baynote cleanup` (kills only the pid recorded at launch).

## Doctor

```bash
VERIFY_RUN_ID=… VERIFY_BASE_URL=http://127.0.0.1:3100 \
  .cursor/skills/verify-baynote/bin/verify-baynote doctor
```

Pass criteria: HTTP 200 on `/iniciar-sesion`, Spanish heading present, and if a pid file exists the process is alive. Run doctor first whenever anything looks off. If doctor fails, read `$LOG_FILE` from launch — do not drive.

## Drive

Primary harness: **Playwright** (already a repo dep). Prefer role + accessible name and `#id` fields used in `tests/e2e/mechanic-flow.spec.ts` and the feature map under `features/`.

Auth helper (one mapped feature):

```bash
export VERIFY_ARTIFACT_DIR="$ARTIFACT_DIR/auth-sign-in"
node .cursor/skills/verify-baynote/bin/drive-sign-in.mjs
```

- With `E2E_EMAIL` + `E2E_PASSWORD`: opens `/iniciar-sesion`, fills `#email` / `#password`, clicks **Entrar**.
- Without: opens `/crear-cuenta`, fills workshop signup fields, clicks **Crear mi cuenta**. Supabase must have confirm-email **off**, or the helper fails with an explicit message.

Full mechanic journey (customer → vehicles → job → complete → archive) is covered by the repo e2e and the feature map:

```bash
PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL="$VERIFY_BASE_URL" npm run test:e2e
```

Browser MCP (`cursor-ide-browser`) is allowed for exploratory proof when Playwright is awkward; still use the same Spanish names (`Clientes`, `Agregar cliente`, `Guardar cliente`, …) and still write artifacts under `$ARTIFACT_DIR`.

Stable handles (non-exhaustive):

| Intent | Handle |
| --- | --- |
| Sign-in page | heading `Iniciar sesión`; `#email`, `#password`; button `Entrar` |
| Home | heading `Inicio`; nav links `Clientes`, `Trabajos`, `Agregar trabajo` |
| Customers | heading `Clientes`; link `Agregar cliente`; `#name`, `#phone`; button `Guardar cliente` |
| Add job | heading `Agregar trabajo`; `#title`, `#date`, `#km`; button `Guardar trabajo` |

Read `features/` before inventing a path. If a journey's precondition is missing, report failure in that feature's Gotchas — do not weaken the journey.

## Evidence

Proof root: `.cursor/skills/verify-baynote/artifacts/<RUN_ID>/` (printed as `ARTIFACT_DIR`).

Standards:

- Exercise the real user path (sign-in UI, forms, nav). Do not call server actions or seed helpers as a substitute for the journey under test.
- Capture **action + resulting state**: screenshot + ARIA snapshot (helpers write `*.png` and `*.aria.txt`). Record feature id and entry point in the ARIA file header.
- For mutations (create customer, complete job), confirm from a second view (list, vehicle Historial, archivados).
- Side effects that matter: new customer heading, job status combobox `Completado`, archived badge — not only a toast.
- Mocks only at production boundaries already isolated (none required for the core mechanic path against a real Supabase test project).

Cleanup must not delete this directory.

## Cleanup

```bash
VERIFY_RUN_ID=… .cursor/skills/verify-baynote/bin/verify-baynote cleanup
```

Stops only the Next pid from that run's pid file. Leaves `$ARTIFACT_DIR` and the next log in `$STATE_DIR`. Never `pkill -f next` or kill by port belonging to another session.

## Helpers

| Command | Purpose |
| --- | --- |
| `.cursor/skills/verify-baynote/bin/verify-baynote launch` | Start Next on 3100; print `RUN_ID` / URLs / paths |
| `.cursor/skills/verify-baynote/bin/verify-baynote doctor` | Read-only readiness |
| `.cursor/skills/verify-baynote/bin/verify-baynote evidence` | Ensure / print artifact dir |
| `.cursor/skills/verify-baynote/bin/verify-baynote cleanup` | Tear down launched pid |
| `.cursor/skills/verify-baynote/bin/verify-baynote env` | Non-secret env status |
| `node .cursor/skills/verify-baynote/bin/drive-sign-in.mjs` | Drive auth + write proof |

All helpers are relative to the repo root. `chmod +x` the `verify-baynote` script once if needed.

## Feature map

See [`features/README.md`](features/README.md). Keep the map honest with `/maintain-verification-skill` when routes or copy change.
