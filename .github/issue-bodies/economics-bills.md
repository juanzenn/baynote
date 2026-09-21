## Why

After a liquidation batch, the shop needs a **receipt (bill)** for the client and a fuller in-app record of what was paid.

## What to build

- Generate a bill/receipt **from a liquidation batch**
- **Client delivery:** simple — part lines as amounts, labor amounts, total. **No** worker %, workshop share, or markup-account breakdown
- **App receipt look:** every paid line/sub-line visible
- List/detail; printable or shareable (bill ≠ cotización)

## Blocked by

Economics — Liquidations (slice 1).

## Acceptance criteria

- [ ] Batch can produce a bill
- [ ] Dual presentation (client-simple / app-full)
- [ ] Spanish UI; owner-only; skeletons
- [ ] Consistent with liquidated amounts

## Out of scope

DIAN / fiscal e-invoicing; customer self-serve portal; payroll.
