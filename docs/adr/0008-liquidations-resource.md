# ADR 0008: Liquidaciones as a client-bound resource + public payment page

- **Status:** Accepted
- **Date:** 2026-09-23
- **Related:** [#139](https://github.com/juanzenn/baynote/issues/139); ADR 0002 (client money); ADR 0003 (public token); ADR 0004 (owner gates); next money loop [ADR 0009](./0009-caja-and-payable-lines.md) (Caja → destinations → nómina / proveedores → resumen); bills/receipts #140 still separate

## Context

Workshop clients pay unevenly (subset of part sub-lines or labor). Early drafts treated this as a one-shot **batch**: owner multi-selects free units and immediately marks them liquidated. Product feedback reframed the need as a durable **Liquidación** resource with a **customer-facing payment order** (public page + form), not an owner-only clipboard action.

## Decision

1. **Name:** UI and domain stay **Liquidación** (Spanish product UI). Internally one `liquidations` row per working order — not `liquidation_batches`.
2. **Lifecycle statuses:**
   - `in_progress` — owner drafting; **auto-attach** free liquidatable units for that client.
   - `waiting_on_payment` — owner sent the order; **frozen** (no new attach; attached lines stay held so another liquidación cannot take them); public share link is live.
   - `in_review` — client submitted the public form (method + reference claim); still frozen; awaiting admin.
   - `completed` — **admin confirms** (partial OK): paid units → `liquidated`, unpaid attached → `free`.
   - `cancelled` — manager discard (or auto-cancel of an empty `in_progress` after job sync); attached units released to `free` (or already dropped); share token rotated; terminal.
3. **Cardinality:** at most **one open** liquidación (`in_progress` / `waiting_on_payment` / `in_review`) per `(workshop_id, customer_id)`.
4. **Units:** part sub-lines `base` / `delivery` / `markup` and whole labor lines; whole cents only; statuses `free` | `attached` | `liquidated`.
5. **Public access:** opaque `share_token` route `/t/l/[token]` via SECURITY DEFINER RPCs (same pattern as ADR 0003 job share). Form is **attestation** + destination instructions from Ajustes → Pagos — not Stripe or card capture. **Payment screenshot** (`client_payment_proof_path` in `workshop-media`) is **required for every method**, including efectivo; same requirement on owner manual report.
6. **Access:** workshop liquidaciones UI and confirm/send actions are **manager-only** — owner or administrator (`requireWorkshopManager`, ADR 0005). Members may sync units while editing jobs (member RLS on `liquidatable_units`). Public path is unauthenticated token.
7. **Job line ↔ unit mirror / freeze:**
   - Job `draft`: no liquidatable units (sync drops free / drafting-attached).
   - Job `in_progress` / `completed`: sync creates/updates units from part/labor economics.
   - Unit `free`: mirrors the job line; edit/delete allowed.
   - Unit `attached` on liquidación `in_progress`: **keeps mirroring** amount/label on job-line edit; edit/delete of the job line still allowed (delete removes those drafting-attached units). Liquidación UI may still add/remove lines.
   - Unit `attached` on `waiting_on_payment` / `in_review`: snapshot; **job-line update/delete blocked** (UI + server).
   - Unit `liquidated`: history; **job-line update/delete blocked forever**.
   - After partial confirm, unpaid units released to `free` are mutable again and may join another liquidación.
   - Lock precedence on a line with mixed units: `liquidated` (paid) wins over waiting.

## Consequences

- Do not reintroduce one-shot “pick free lines → mark paid” as the primary model.
- Do not auto-complete on client submit; confirm stays administrative.
- Owner may reopen `waiting_on_payment` → `in_progress` (resume attach + live mirror) or return `in_review` → `waiting_on_payment` (clear claim, keep freeze).
- Owner may **discard** any open liquidación → `cancelled` (releases attached units; settles open payment-plan installments). Job `draft`/`cancelled` sync that empties an `in_progress` liquidación auto-cancels it — frozen waiting/in_review orders need an explicit discard.
- Bills/receipts (#140) and the Caja / owe-lines loop ([ADR 0009](./0009-caja-and-payable-lines.md)) build on this resource later — they are out of scope here. Do not implement #141-style bucket payroll against this ADR.
- Update ADR 0004’s v0 owner-only table when this ships (liquidaciones + Pagos settings).

## Implementation stack

Landed as stacked PRs on top of payment-methods (`cursor/dump-billing-issues-40a3`): schema → calcs → sync → loaders → owner actions → public RPC client → list/create UI → detail UI → public page + nav gates.
