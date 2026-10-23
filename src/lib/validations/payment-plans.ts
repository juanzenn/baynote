import { z } from "zod";

import { copy } from "@/lib/copy";
import { FULL_PERCENT_BPS } from "@/lib/calculations/payment-plan";
import { percentToBps } from "@/lib/money";

const installmentRowSchema = z.object({
  dueOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, copy.liquidations.errors.planDueOn),
  percent: z
    .string()
    .trim()
    .min(1, copy.liquidations.errors.planPercent)
    .refine((raw) => {
      const bps = percentToBps(raw);
      return bps != null && bps > 0 && bps <= FULL_PERCENT_BPS;
    }, copy.liquidations.errors.planPercent),
});

export const createPaymentPlanSchema = z
  .object({
    installments: z
      .array(installmentRowSchema)
      .min(2, copy.liquidations.errors.planRows),
  })
  .superRefine((value, ctx) => {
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
  values: CreatePaymentPlanValues,
): number[] {
  return values.installments.map((row) => percentToBps(row.percent)!);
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
