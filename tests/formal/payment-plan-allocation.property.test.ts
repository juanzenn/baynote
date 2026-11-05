/**
 * Bounded generative checks for payment-plan cent/bps allocation.
 * Invoked by `.cursor/skills/verify-payment-plan-allocation` — keep in sync with
 * `src/lib/calculations/payment-plan.ts`.
 */
import { describe, expect, it } from "vitest";

import {
  FULL_PERCENT_BPS,
  allocateBpsAcrossAmounts,
  allocateInstallmentCents,
  percentBpsFromAmounts,
} from "@/lib/calculations/payment-plan";

/** Deterministic LCG so CI/local reruns match. */
function makeRng(seed: number) {
  let state = seed >>> 0;
  return {
    next(): number {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    int(min: number, maxInclusive: number): number {
      return min + Math.floor(this.next() * (maxInclusive - min + 1));
    },
  };
}

/** Positive ints that sum exactly to `total`, length `parts` (>= 1). */
function randomComposition(
  rng: ReturnType<typeof makeRng>,
  total: number,
  parts: number,
): number[] {
  if (parts === 1) return [total];
  const cuts: number[] = [];
  for (let i = 0; i < parts - 1; i += 1) {
    cuts.push(rng.int(1, total - 1));
  }
  cuts.sort((a, b) => a - b);
  const out: number[] = [];
  let prev = 0;
  for (const cut of cuts) {
    out.push(cut - prev);
    prev = cut;
  }
  out.push(total - prev);
  for (let i = 0; i < out.length; i += 1) {
    if (out[i]! <= 0) {
      return randomComposition(rng, total, parts);
    }
  }
  return out;
}

describe("formal: allocateInstallmentCents", () => {
  it("always sums to the order total for random valid bps splits (bound)", () => {
    const rng = makeRng(0xba71_07e);
    const samples = 2_000;
    for (let i = 0; i < samples; i += 1) {
      const orderTotalCents = rng.int(1, 50_000);
      const parts = rng.int(1, 8);
      const percentBpsList = randomComposition(rng, FULL_PERCENT_BPS, parts);
      let amounts: number[];
      try {
        amounts = allocateInstallmentCents(orderTotalCents, percentBpsList);
      } catch (err) {
        // Last-row remainder can be non-positive when early roundHalfUp rows overshoot.
        expect(String(err)).toMatch(/installment_amount_non_positive/);
        continue;
      }
      expect(amounts).toHaveLength(parts);
      expect(amounts.reduce((s, n) => s + n, 0)).toBe(orderTotalCents);
      for (const amount of amounts) {
        expect(Number.isInteger(amount)).toBe(true);
      }
    }
  });

  it("rejects compositions that do not sum to 100% (fuzz)", () => {
    const rng = makeRng(0x51de);
    for (let i = 0; i < 200; i += 1) {
      const parts = rng.int(2, 5);
      let list = randomComposition(rng, FULL_PERCENT_BPS, parts);
      list = list.map((v, idx) => (idx === 0 ? v + 1 : v));
      expect(() => allocateInstallmentCents(10_000, list)).toThrow(
        /percent_bps_must_sum_100|invalid_percent_bps/,
      );
    }
  });

  /**
   * FINDING (product): early rows use roundHalfUp without a >0 guard; only the
   * last row rejects non-positive remainders. Tiny totals + many slices can
   * yield a 0¢ installment while still summing to the order.
   * `it.fails` flips to red once someone fixes the allocator — then drop this
   * case and enforce positivity in the generative test above.
   */
  it.fails(
    "FINDING: every installment amount should be > 0 (known counterexample)",
    () => {
      const percentBpsList = [1399, 166, 859, 2517, 1248, 3444, 3, 364];
      const amounts = allocateInstallmentCents(155, percentBpsList);
      expect(amounts.every((amount) => amount > 0)).toBe(true);
    },
  );
});

describe("formal: percentBpsFromAmounts", () => {
  it("always sums to 100% for random positive amount lists (bound)", () => {
    const rng = makeRng(0xc0ffee);
    for (let i = 0; i < 2_000; i += 1) {
      const parts = rng.int(1, 8);
      const total = rng.int(parts, 100_000);
      const amounts = randomComposition(rng, total, parts);
      const bps = percentBpsFromAmounts(amounts);
      expect(bps.reduce((s, n) => s + n, 0)).toBe(FULL_PERCENT_BPS);
      for (const row of bps) {
        expect(row).toBeGreaterThan(0);
      }
    }
  });
});

describe("formal: allocateBpsAcrossAmounts", () => {
  it("always sums to the bps budget (bound)", () => {
    const rng = makeRng(0x0b17);
    for (let i = 0; i < 2_000; i += 1) {
      const parts = rng.int(1, 8);
      const total = rng.int(parts, 80_000);
      const amounts = randomComposition(rng, total, parts);
      const budgetBps = rng.int(1, FULL_PERCENT_BPS);
      try {
        const bps = allocateBpsAcrossAmounts(amounts, budgetBps);
        expect(bps.reduce((s, n) => s + n, 0)).toBe(budgetBps);
        for (const row of bps) {
          expect(row).toBeGreaterThan(0);
        }
      } catch (err) {
        expect(String(err)).toMatch(/installment_bps_non_positive/);
      }
    }
  });
});

describe("formal: allocate then re-derive bps still sums 100%", () => {
  it("percentBpsFromAmounts(allocateInstallmentCents(...)) sums to 100%", () => {
    const rng = makeRng(0xdead_beef);
    for (let i = 0; i < 1_000; i += 1) {
      const orderTotalCents = rng.int(100, 50_000);
      const parts = rng.int(1, 6);
      const percentBpsList = randomComposition(rng, FULL_PERCENT_BPS, parts);
      let amounts: number[];
      try {
        amounts = allocateInstallmentCents(orderTotalCents, percentBpsList);
      } catch (err) {
        expect(String(err)).toMatch(/installment_amount_non_positive/);
        continue;
      }
      const again = percentBpsFromAmounts(amounts);
      expect(again.reduce((s, n) => s + n, 0)).toBe(FULL_PERCENT_BPS);
    }
  });
});
