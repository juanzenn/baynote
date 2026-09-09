# Demo seed

Fill **one** workshop (one auth user) with believable sample data for demos and portfolio screenshots.

## Do not

- Run this against a friend’s production login by default.
- Point `--email` at an account you care about without reading the safety flags.
- Expect the script to wipe data — it only inserts (and `--force` only skips the “already has customers” guard).

## Run

```bash
# 1. Create the demo user in the app (Crear cuenta) first.
# 2. Then:
npm run db:seed -- --email=YOUR_DEMO_EMAIL --confirm-demo-seed
```

See the root [README](../README.md#demo-seed-optional) for env requirements and what gets created.
