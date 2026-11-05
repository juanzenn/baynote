# Demo seed

Fill **one** workshop (one auth user) with believable sample data for demos and portfolio screenshots.

## Do not

- Run this against a friend’s production login by default.
- Point `--email` at an account you care about without reading the safety flags.
- Expect the script to wipe data — it only inserts (and `--force` only skips the “already has customers” guard).

## Run

```bash
# 1. Create the demo user in the app (Crear cuenta) first.
# 2. Then (flags are required on the CLI — not baked into npm run db:seed):
npm run db:seed -- --email=YOUR_DEMO_EMAIL --confirm-demo-seed
```

Optional allowlist: set `ALLOW_SEED_PROJECT_REF` in `.env` to the Supabase project ref (`https://<ref>.supabase.co`). If set, the script refuses when `NEXT_PUBLIC_SUPABASE_URL` points elsewhere.

See the root [README](../README.md#demo-seed-optional) for env requirements and what gets created.
