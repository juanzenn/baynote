# Sign in

Sign in (or first-time sign-up) puts a mechanic into their workshop home (**Inicio**) with the Spanish shell nav visible.

## Sub-features

- `auth-sign-in` signs in an existing user from `/iniciar-sesion`.
- `auth-sign-up` creates a workshop account from `/crear-cuenta` when confirm-email is off.
- `auth-home` shows heading `Inicio` and nav links `Clientes`, `Trabajos`, `Agregar trabajo`.

## How to get to it (user POV)

- Open **Iniciar sesión** and submit email + password (**Entrar**).
- Open **Crear cuenta**, fill workshop fields, submit **Crear mi cuenta**.
- Signed-out visit to `/` redirects into the auth/app flow toward home after a session exists.

## Driving it with Playwright

Preconditions:

- `verify-baynote doctor` is OK on `VERIFY_BASE_URL`.
- Either `E2E_EMAIL` + `E2E_PASSWORD` are set, or the Supabase project allows unconfirmed sign-up sessions.

- **Existing user.** Run `VERIFY_ARTIFACT_DIR="$ARTIFACT_DIR/auth-sign-in" node .cursor/skills/verify-baynote/bin/drive-sign-in.mjs` with E2E vars set. The helper opens `/iniciar-sesion`, fills `#email` / `#password`, clicks **Entrar**. Observable: URL matches `/inicio`, heading `Inicio` visible.
- **Sign-up path.** Unset E2E vars and run the same helper. Observable: same home state; failure if the confirm-email message appears.
- **Proof.** Artifacts `sign-in-inicio.png` and `sign-in-inicio.aria.txt` under `$ARTIFACT_DIR/auth-sign-in` name Baynote home and the entry path used.

## Gotchas

- Confirm-email enabled → sign-up never reaches `/inicio`; set E2E credentials instead.
- Driving `:3000` that a human started can steal or confuse their session — use the verify launch on **3100**.
- Shared Supabase: concurrent verify runs signing up many users can hit rate limits; prefer one fixed E2E user.
