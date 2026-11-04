import { z } from "zod";

import { copy } from "@/lib/copy";
import { FULL_PERCENT_BPS } from "@/lib/calculations/payment-plan";
import { dollarsToCents, percentToBps } from "@/lib/money";

const dueOnSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, copy.liquidations.errors.planDueOn);

const percentInstallmentRowSchema = z.object({
  dueOn: dueOnSchema,
  percent: z
    .string()
    .trim()
    .min(1, copy.liquidations.errors.planPercent)
    .refine((raw) => {
      const bps = percentToBps(raw);
      return bps != null && bps > 0 && bps <= FULL_PERCENT_BPS;
    }, copy.liquidations.errors.planPercent),
});

const amountInstallmentRowSchema = z.object({
  dueOn: dueOnSchema,
  amount: z
    .string()
    .trim()
    .min(1, copy.liquidations.errors.planAmount)
    .refine((raw) => {
      const cents = dollarsToCents(raw);
      return cents != null && cents > 0;
    }, copy.liquidations.errors.planAmount),
});

const percentPlanSchema = z.object({
  mode: z.literal("percent"),
  installments: z
    .array(percentInstallmentRowSchema)
    .min(2, copy.liquidations.errors.planRows),
});

const amountPlanSchema = z.object({
  mode: z.literal("amount"),
  installments: z
    .array(amountInstallmentRowSchema)
    .min(2, copy.liquidations.errors.planRowsAmount),
});

export const createPaymentPlanSchema = z
  .discriminatedUnion("mode", [percentPlanSchema, amountPlanSchema])
  .superRefine((value, ctx) => {
    if (value.mode !== "percent") {
      return;
    }
    const bpsList = value.installments.map((row) => percentToBps(row.percent)!);
    const sum = bpsList.reduce((acc, bps) => acc + bps, 0);
    if (sum !== FULL_PERCENT_BPS) {
      ctx.addIssue({
        code: "custom",
        message: copy.liquidations.errors.planPercent,
        path: ["installments"],
      });
    }
  });

export type CreatePaymentPlanValues = z.infer<typeof createPaymentPlanSchema>;

export function createPaymentPlanBpsList(
  values: Extract<CreatePaymentPlanValues, { mode: "percent" }>,
): number[] {
  return values.installments.map((row) => percentToBps(row.percent)!);
}

export function createPaymentPlanAmountCentsList(
  values: Extract<CreatePaymentPlanValues, { mode: "amount" }>,
): number[] {
  return values.installments.map((row) => dollarsToCents(row.amount)!);
}

const updatePercentInstallmentRowSchema = percentInstallmentRowSchema.extend({
  id: z.string().uuid().optional(),
});

const updateAmountInstallmentRowSchema = amountInstallmentRowSchema.extend({
  id: z.string().uuid().optional(),
});

const updatePercentPlanSchema = z.object({
  mode: z.literal("percent"),
  installments: z
    .array(updatePercentInstallmentRowSchema)
    .min(1, copy.liquidations.errors.planRows),
});

const updateAmountPlanSchema = z.object({
  mode: z.literal("amount"),
  installments: z
    .array(updateAmountInstallmentRowSchema)
    .min(1, copy.liquidations.errors.planRowsAmount),
});

/**
 * Update unpaid installments on an existing plan. Percents are of the
 * **remaining** balance (or the full order when nothing is paid yet).
 */
export const updatePaymentPlanSchema = z
  .discriminatedUnion("mode", [updatePercentPlanSchema, updateAmountPlanSchema])
  .superRefine((value, ctx) => {
    if (value.mode !== "percent") {
      return;
    }
    const bpsList = value.installments.map((row) => percentToBps(row.percent)!);
    const sum = bpsList.reduce((acc, bps) => acc + bps, 0);
    if (sum !== FULL_PERCENT_BPS) {
      ctx.addIssue({
        code: "custom",
        message: copy.liquidations.errors.planPercent,
        path: ["installments"],
      });
    }
  });

export type UpdatePaymentPlanValues = z.infer<typeof updatePaymentPlanSchema>;

export function updatePaymentPlanBpsList(
  values: Extract<UpdatePaymentPlanValues, { mode: "percent" }>,
): number[] {
  return values.installments.map((row) => percentToBps(row.percent)!);
}

export function updatePaymentPlanAmountCentsList(
  values: Extract<UpdatePaymentPlanValues, { mode: "amount" }>,
): number[] {
  return values.installments.map((row) => dollarsToCents(row.amount)!);
}

export const confirmInstallmentSchema = z.object({
  notes: z.string().trim().max(2000).optional(),
});

export type ConfirmInstallmentValues = z.infer<typeof confirmInstallmentSchema>;

export const reportInstallmentSchema = z.object({
  paymentMethodId: z
    .string()
    .uuid({ message: copy.liquidations.public.errors.method }),
  paymentReference: z.string().trim().max(200),
  notes: z.string().trim().max(2000).optional(),
});

export type ReportInstallmentValues = z.infer<typeof reportInstallmentSchema>;
