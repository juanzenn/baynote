# Mechanic job flow

The core notebook journey: customer → two vehicles → job with part, labor, and photo → complete → vehicle Historial → archive customer → find via **Ver archivados**.

## Sub-features

- `vehicle-add` adds vehicles under a customer.
- `job-create` logs a trabajo on a vehicle.
- `job-lines` adds one repuesto, one mano de obra, and one photo.
- `job-complete` marks the job Completado.
- `job-historial` shows the job on the vehicle timeline.
- `customer-archive` archives the customer and recovers them from archivados.

## How to get to it (user POV)

- Start from a signed-in session; create or open a customer; **Agregar vehículo**; from the vehicle, **Agregar trabajo**; complete; return via **Volver al vehículo**; archive from the customer page.

## Driving it with Playwright

Preconditions:

- Doctor OK; signed in; disposable customer name.
- Photo fixture: `tests/e2e/fixtures/sample.jpg`.

Preferred one-shot:

```bash
PLAYWRIGHT_SKIP_WEBSERVER=1 PLAYWRIGHT_BASE_URL="$VERIFY_BASE_URL" npm run test:e2e
```

That runs `tests/e2e/mechanic-flow.spec.ts` against the verify instance. Copy the Playwright report/screenshots you need into `$ARTIFACT_DIR/mechanic-job-flow/` (the e2e reporter does not write there by default).

Key observables from the user path:

- After complete: combobox `Cambiar estado` text `Completado`; button `Completar` gone.
- On vehicle Historial card: job title, km (`50.500 km` for the e2e values), `Completado`.
- After archive: active **Clientes** list has no link; **Ver archivados** does.

## Gotchas

- Date picker: use `#date` + `button[data-day]` for today (see e2e `pickToday`).
- Use `main`-scoped **Agregar trabajo** on the vehicle page so the shell nav link is not clicked by mistake.
- Labor save button label is **Guardar** (not “Guardar mano de obra”).
- Completing a job is not the same as liquidación / Caja — those are separate manager flows not in this map yet.
