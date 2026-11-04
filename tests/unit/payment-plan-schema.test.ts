import { describe, expect, it } from "vitest";

import {
  createPaymentPlanAmountCentsList,
  createPaymentPlanBpsList,
  createPaymentPlanSchema,
  updatePaymentPlanAmountCentsList,
  updatePaymentPlanSchema,
} from "@/lib/validations/payment-plans";

describe("createPaymentPlanSchema", () => {
  it("accepts a percent plan that sums to 100", () => {
    const parsed = createPaymentPlanSchema.safeParse({
      mode: "percent",
      installments: [
        { dueOn: "2026-11-10", percent: "50" },
        { dueOn: "2026-12-10", percent: "50" },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.mode === "percent") {
      expect(createPaymentPlanBpsList(parsed.data)).toEqual([5000, 5000]);
    }
  });

  it("rejects percent plans that do not sum to 100", () => {
    const parsed = createPaymentPlanSchema.safeParse({
      mode: "percent",
      installments: [
        { dueOn: "2026-11-10", percent: "40" },
        { dueOn: "2026-12-10", percent: "50" },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts amount rows and parses cents", () => {
    const parsed = createPaymentPlanSchema.safeParse({
      mode: "amount",
      installments: [
        { dueOn: "2026-11-10", amount: "100" },
        { dueOn: "2026-11-20", amount: "50.00" },
        { dueOn: "2026-11-30", amount: "50" },
        { dueOn: "2026-12-05", amount: "20" },
        { dueOn: "2026-12-10", amount: "20" },
        { dueOn: "2026-12-15", amount: "20" },
        { dueOn: "2026-12-20", amount: "40" },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.mode === "amount") {
      expect(createPaymentPlanAmountCentsList(parsed.data)).toEqual([
        10_000, 5_000, 5_000, 2_000, 2_000, 2_000, 4_000,
      ]);
    }
  });

  it("rejects zero amounts", () => {
    const parsed = createPaymentPlanSchema.safeParse({
      mode: "amount",
      installments: [
        { dueOn: "2026-11-10", amount: "0" },
        { dueOn: "2026-11-20", amount: "100" },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("updatePaymentPlanSchema", () => {
  it("accepts a single unpaid amount row with an id", () => {
    const parsed = updatePaymentPlanSchema.safeParse({
      mode: "amount",
      installments: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          dueOn: "2026-12-01",
          amount: "200",
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.mode === "amount") {
      expect(updatePaymentPlanAmountCentsList(parsed.data)).toEqual([20_000]);
    }
  });

  it("accepts new unpaid rows without ids", () => {
    const parsed = updatePaymentPlanSchema.safeParse({
      mode: "percent",
      installments: [
        { dueOn: "2026-12-01", percent: "40" },
        { dueOn: "2026-12-15", percent: "60" },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects percent updates that do not sum to 100", () => {
    const parsed = updatePaymentPlanSchema.safeParse({
      mode: "percent",
      installments: [
        { dueOn: "2026-12-01", percent: "40" },
        { dueOn: "2026-12-15", percent: "40" },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
