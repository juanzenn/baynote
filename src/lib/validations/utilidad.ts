import { z } from "zod";

import { copy } from "@/lib/copy";
import { dollarsToCents } from "@/lib/money";

export const withdrawUtilidadSchema = z.object({
  amountDollars: z
    .string()
    .trim()
    .min(1, copy.utilidad.errors.amount)
    .refine((value) => {
      const cents = dollarsToCents(value);
      return cents != null && cents > 0;
    }, copy.utilidad.errors.amount),
  destinationId: z.string().uuid({
    message: copy.oweLines.errors.destination,
  }),
  notes: z.string().trim().max(500).optional(),
});

export type WithdrawUtilidadValues = z.infer<typeof withdrawUtilidadSchema>;

export function withdrawUtilidadToCents(
  values: WithdrawUtilidadValues,
): number | null {
  return dollarsToCents(values.amountDollars);
}
