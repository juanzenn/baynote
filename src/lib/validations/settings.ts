import { z } from "zod";

import { copy } from "@/lib/copy";
import { dollarsToCents, percentToBps } from "@/lib/money";

export const workshopSettingsSchema = z.object({
  workshopName: z
    .string()
    .trim()
    .max(120, copy.settings.errors.workshopName),
  markupPercent: z
    .string()
    .trim()
    .min(1, copy.auth.errors.required)
    .refine((value) => {
      const bps = percentToBps(value);
      return bps !== null && bps >= 0 && bps <= 100_000;
    }, copy.settings.errors.markup),
  laborRateDollars: z
    .string()
    .trim()
    .min(1, copy.auth.errors.required)
    .refine((value) => {
      const cents = dollarsToCents(value);
      return cents !== null && cents >= 0;
    }, copy.settings.errors.laborRate),
});

export type WorkshopSettingsValues = z.infer<typeof workshopSettingsSchema>;

export function settingsToColumns(values: WorkshopSettingsValues) {
  const partsMarkupBps = percentToBps(values.markupPercent);
  const defaultLaborRateCents = dollarsToCents(values.laborRateDollars);

  if (partsMarkupBps === null || defaultLaborRateCents === null) {
    throw new Error("Invalid settings values");
  }

  return {
    workshopName: values.workshopName,
    partsMarkupBps,
    defaultLaborRateCents,
  };
}
