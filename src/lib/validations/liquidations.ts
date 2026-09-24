import { z } from "zod";

import { copy } from "@/lib/copy";

export const createLiquidationSchema = z.object({
  customerId: z.string().uuid({ message: copy.liquidations.errors.customer }),
});

export type CreateLiquidationValues = z.infer<typeof createLiquidationSchema>;

export const confirmLiquidationSchema = z.object({
  unitIds: z
    .array(z.string().uuid())
    .min(1, copy.liquidations.errors.selectUnits),
  notes: z.string().trim().max(2000).optional(),
});

export type ConfirmLiquidationValues = z.infer<typeof confirmLiquidationSchema>;

export const sendLiquidationSchema = z.object({
  unitIds: z
    .array(z.string().uuid())
    .min(1, copy.liquidations.errors.selectUnits),
});

export type SendLiquidationValues = z.infer<typeof sendLiquidationSchema>;

export const reportManualPaymentSchema = z.object({
  paymentMethodId: z
    .string()
    .uuid({ message: copy.liquidations.public.errors.method }),
  paymentReference: z.string().trim().max(200),
  notes: z.string().trim().max(2000).optional(),
});

export type ReportManualPaymentValues = z.infer<
  typeof reportManualPaymentSchema
>;

export const publicPaymentSubmitSchema = z.object({
  paymentMethodId: z
    .string()
    .uuid({ message: copy.liquidations.public.errors.method }),
  paymentReference: z.string().trim().max(200),
});

export type PublicPaymentSubmitValues = z.infer<
  typeof publicPaymentSubmitSchema
>;
