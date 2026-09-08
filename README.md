# Baynote

Workshop maintenance logger for independent mechanics. A digital notebook: customers, vehicles, jobs, parts vs labor, and before/after photos.

The product UI is **Spanish** (Venezuela). This repo’s docs stay in English.

MVP spec: [`docs/mvp-spec.md`](./docs/mvp-spec.md)  
Issue backlog: [`docs/backlog.md`](./docs/backlog.md)

## Stack

Next.js (App Router), TypeScript, Tailwind, shadcn/ui, Supabase, Drizzle, React Hook Form, Zod, Vitest, Playwright. Package manager: **npm**.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run typecheck
npm run lint
```

Copy [`.env.example`](./.env.example) to `.env.local` when you have a Supabase project. This CL only wires the clients; schema, auth, and RLS come next.

CRUD must use the cookie-scoped **anon** client. The service role key is for migrations and admin tasks only.
