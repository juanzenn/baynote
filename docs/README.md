# Docs

| Doc | Purpose |
| --- | --- |
| [patterns.md](./patterns.md) | Living house style + Known debt |
| [adr/](./adr/) | Architecture Decision Records |
| [deploy.md](./deploy.md) | Vercel + Supabase production setup |
| [e2e.md](./e2e.md) | Playwright strategy and env |
| [seed.md](./seed.md) | Demo seed safety and usage |
| [job-to-liquidation-lifecycle.md](./job-to-liquidation-lifecycle.md) | Job → liquidación confidence map (through client claim) → #200 |

## ADR index

| ADR | Status | Title |
| --- | --- | --- |
| [0001](./adr/0001-tenancy-membership.md) | Accepted | Tenancy and membership |
| [0002](./adr/0002-money-cents-and-markup.md) | Accepted | Money — cents, markup, client presentation |
| [0003](./adr/0003-public-job-share-and-client-quote.md) | Accepted | Public job share and PDF quote |
| [0004](./adr/0004-data-access-architecture.md) | Accepted | Data access architecture (+ role gates) |
| [0005](./adr/0005-permission-matrix.md) | Accepted | Permission matrix (owner / administrator / member) → #116 |
| [0006](./adr/0006-subscription-tiers.md) | Deferred | Subscriptions / tiers → #118 |
| [0007](./adr/0007-encryption-at-rest.md) | Deferred | Encryption at rest → #114 |
| [0008](./adr/0008-liquidations-resource.md) | Accepted | Liquidaciones resource + public payment page → #139 |
| [0009](./adr/0009-caja-and-payable-lines.md) | Accepted (model; Slices 1–5 shipped) | Caja + destinations + owe lines / Nómina + proveedores / utilidad + resumen → #176–#181 |

Agent entrypoint: root [`AGENTS.md`](../AGENTS.md).
