import { z } from "zod";

import { copy } from "@/lib/copy";
import { dollarsToCents, centsToDollarString } from "@/lib/money";

const optionalText = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
);

function parseNonNegativeInt(raw: unknown): number | null {
  if (raw == null || raw === "") {
    return 0;
  }
  const value = typeof raw === "string" ? raw.trim() : raw;
  if (typeof value === "string" && !/^\d+$/.test(value)) {
    return null;
  }
  const n = typeof value === "number" ? value : Number.parseInt(String(value), 10);
  if (!Number.isInteger(n) || n < 0) {
    return null;
  }
  return n;
}

export const laborFormSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(1, copy.labor.errors.description)
      .max(500, copy.labor.errors.description),
    hours: z.preprocess(
      (value) => (value == null || value === "" ? "0" : value),
      z
        .string()
        .trim()
        .refine((value) => parseNonNegativeInt(value) !== null, {
          message: copy.labor.errors.duration,
        }),
    ),
    minutes: z.preprocess(
      (value) => (value == null || value === "" ? "0" : value),
      z
        .string()
        .trim()
        .refine((value) => {
          const n = parseNonNegativeInt(value);
          return n !== null && n < 60;
        }, {
          message: copy.labor.errors.minutes,
        }),
    ),
    hourlyRateDollars: z
      .string()
      .trim()
      .min(1, copy.labor.errors.hourlyRate)
      .refine((value) => {
        const cents = dollarsToCents(value);
        return cents !== null && cents >= 0;
      }, copy.labor.errors.hourlyRate),
    notes: optionalText,
  })
  .superRefine((values, ctx) => {
    const hours = parseNonNegativeInt(values.hours) ?? 0;
    const minutes = parseNonNegativeInt(values.minutes) ?? 0;
    if (hours * 60 + minutes <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.labor.errors.duration,
        path: ["hours"],
      });
    }
  });

export type LaborFormValues = z.input<typeof laborFormSchema>;
export type LaborFormParsed = z.output<typeof laborFormSchema>;

export function laborToColumns(values: LaborFormParsed) {
  const hours = parseNonNegativeInt(values.hours) ?? 0;
  const minutes = parseNonNegativeInt(values.minutes) ?? 0;
  const durationMinutes = hours * 60 + minutes;
  const hourlyRateCents = dollarsToCents(values.hourlyRateDollars);
  if (durationMinutes <= 0 || hourlyRateCents === null) {
    throw new Error("Invalid labor values");
  }

  return {
    description: values.description,
    duration_minutes: durationMinutes,
    hourly_rate_cents: hourlyRateCents,
    notes: values.notes,
  };
}

export function durationToHoursMinutes(durationMinutes: number): {
  hours: string;
  minutes: string;
} {
  const hours = Math.trunc(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return {
    hours: String(hours),
    minutes: String(minutes),
  };
}

export function hourlyRateCentsToDollars(cents: number): string {
  return centsToDollarString(cents);
}
