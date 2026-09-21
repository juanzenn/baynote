## Why

Workshop clients pay unevenly: sometimes only parts, sometimes only labor, sometimes a subset of sub-lines. Owners need an **owner-only liquidations** module to select what’s being paid and record the batch.

Supersedes the old #96–#98 “accounting first” order. **This is slice 1** of progressive economics: liquidations → bills → payroll → overview.

## What to build

### Payment methods (Settings)

New owner-only Ajustes section with Venezuelan methods and **structured fields**:

| Kind | Fields |
| --- | --- |
| Pago Móvil | banco, teléfono, cédula |
| Transferencia | banco, cédula, número de cuenta |
| Zelle | email |
| Binance | email / id |
| Efectivo | _(none)_ |

Owner enables methods and saves destination values. Used when recording a liquidation batch.

### Liquidatable rows

- Jobs are quotes first. Rows **unlock at `in_progress`** (also while `completed`).
- Sync create/remove when parts/labor lines are added/removed/updated.
- `draft`: no open rows. `cancelled`: drop unliquidated; keep liquidated history.
- **Part** selectable sub-lines (whole amounts only, no partial $): **base**, **delivery**, **markup**.
- **Labor** line liquidatable as a whole; worker % visible in digest only (not separately selectable).
- Default UX may “select whole part” (all sub-lines).

### Batches

- **Per client only** (multi-job OK; never cross-client).
- Owner multi-selects open units → payment method + reference + date → mark liquidated.
- Leftover sub-lines stay open.

## Access

**Owner only** (`requireWorkshopOwner`). Members must not see liquidations UI or payment-method settings. (Aligns with ADR 0004 v0; #116 may formalize later.)

## Acceptance criteria

- [ ] Owner Settings section for payment methods with structured fields above
- [ ] Liquidatable units sync from job lines for `in_progress` / `completed`
- [ ] Owner can select sub-lines / labor lines per client and create a batch
- [ ] Whole amounts only; history of who paid what is preserved
- [ ] Spanish UI; skeletons; Vitest for sub-line cents + sync rules
- [ ] Members cannot access routes/actions

## Out of scope

Bill/receipt generation (next issue); payroll UI; money overview; fiscal e-invoicing; Stripe/#118.
