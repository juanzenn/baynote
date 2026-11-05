---
name: verify-payment-plan-allocation
description: Formally (bounded generative) verify Baynote payment-plan cent and bps allocation invariants in src/lib/calculations/payment-plan.ts. Use when changing allocateInstallmentCents, percentBpsFromAmounts, allocateBpsAcrossAmounts, installment editing, or any code that must keep plan rows summing to the order total / 100%.
---

# Verify payment-plan allocation

## Property (plain words)

**Harm if broken:** a payment plan’s installment cents (or percent rows) no longer add up to the order — customers under/over-pay and the shop’s remaining balance lies.

**Property:** for every valid input in scope, `allocateInstallmentCents` returns positive whole cents that **sum exactly to `orderTotalCents`**; `percentBpsFromAmounts` / `allocateBpsAcrossAmounts` return positive whole bps that **sum exactly to 100% or the given budget**.

## Why this tool

TypeScript has no cheap whole-program prover here. The check runs the **real functions** under a seeded generative (Monte Carlo) bound via Vitest — not a hand-written model of rounding. That is the lowest-cost way to search orders of splits the unit examples miss. Prefer this over inventing a TLA+ model of the same pure arithmetic.

## Covered code

| Path | Symbols |
| --- | --- |
| `src/lib/calculations/payment-plan.ts` | `allocateInstallmentCents`, `percentBpsFromAmounts`, `allocateBpsAcrossAmounts`, `FULL_PERCENT_BPS` |
| Callers (not executed by this check) | `src/lib/actions/payment-plans.ts`, `src/components/payment-plan-section.tsx` |

**Sync commit** (last confirmed the check describes the code): `eff724db4d652fff1d0d7c3e2b7c1c72de2dcc99`

Move this sync commit forward only after you re-read those symbols and confirm the invariants still match the implementation (including the last-row remainder pattern).

## Bounds and assumptions

- Generative samples: thousands of random compositions (see `tests/formal/payment-plan-allocation.property.test.ts`), seeded RNGs (reruns are stable).
- `orderTotalCents` / amount totals bounded (roughly 1…100_000); installment arity 1…8.
- Inputs outside the functions’ documented preconditions may throw (`invalid_allocation_input`, `percent_bps_must_sum_100`, `installment_amount_non_positive`, `installment_bps_non_positive`) — throws are allowed; silent wrong sums are not.
- Does **not** prove UI validation, DB constraints, concurrency of plan edits, or paid-to-date ledger integrity beyond these pure allocators.
- A pass covers the bound + seeds, not every integer forever.

## Open finding (do not paper over)

Early `allocateInstallmentCents` rows can be **0¢** while the vector still sums to the order. Only the last row rejects a non-positive remainder.

Counterexample:

1. Order total **155** cents.
2. Percent bps `[1399, 166, 859, 2517, 1248, 3444, 3, 364]` (sum 10000).
3. Result amounts include a **0** (observed: `[22, 3, 13, 39, 19, 53, 0, 6]`).

Tracked in the suite as `it.fails("FINDING: every installment amount should be > 0 …")`. When product code gains a >0 guard (or merges tiny slices), that example should start passing positivity — remove `it.fails` and enforce `amount > 0` in the generative sum test. Do not delete the finding by weakening the property.

## When a change touches coverage

If the diff edits `payment-plan.ts` allocation helpers or changes how actions trust their sums, run this skill before claiming the change is safe. If the property is intentionally changed, update the test and this skill together, then advance the sync commit.

## Run

From repo root:

```bash
npx vitest run tests/formal/payment-plan-allocation.property.test.ts
```

Expect all describes green. Runtime should stay well under a minute.

Hand unit examples remain in `tests/unit/payment-plan.test.ts`; do not delete them — this file searches the space between examples.

## Reading a failure

Vitest prints the failing sample values. Translate to shop language, e.g.:

1. Order total X cents.
2. Percent rows (bps) P1…Pn that sum to 10000.
3. Allocator returned amounts that sum to Y ≠ X (or a non-positive row).

That sequence is the counterexample. Do not “fix” a real product bug by loosening the invariant unless the user asks to change the product rule.

## Distinguishing model error vs product bug

These tests call production functions directly — there is no separate model. A failure is a product bug (or an intentional API change). If you only changed the test generator and it fails spuriously, fix the generator; do not weaken `sum === orderTotalCents`.

## Able to fail (sanity)

To confirm the harness still catches breaks, temporarily replace the last-row remainder in `allocateInstallmentCents` with another `roundHalfUp` (so the sum can drift), run the command above, expect failure, then **revert** the scratch change and re-run until green.

## Related

After intentional product changes to this area, bring the skill back in line with `/maintain-formal-verification-skill`.
