# Baynote

Workshop maintenance logger for independent mechanics. A digital notebook: customers, vehicles, jobs, parts vs labor, and before/after photos.

The product UI is **Spanish** (Venezuela). This repo’s docs stay in English.

MVP spec: [`docs/mvp-spec.md`](./docs/mvp-spec.md)  
Issue backlog: [`docs/backlog.md`](./docs/backlog.md)

## Stack

Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Supabase, Drizzle, React Hook Form, Zod, Vitest, Playwright. Package manager: **npm**.

## Status

Specification and GitHub-ready issues only. Application code has not started.

To publish the backlog as GitHub issues (needs `issues:write` on this repo):

```bash
python3 scripts/create-github-issues.py --dry-run
python3 scripts/create-github-issues.py
```

After this is on `main`, you can also run **Actions → Import MVP issues**.
