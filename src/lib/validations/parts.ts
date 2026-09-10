import { z } from "zod";

import { copy } from "@/lib/copy";
import { parseQuantityMillis, formatQuantityFromMillis } from "@/lib/calculations/quantity";
import { dollarsToCents, centsToDollarString } from "@/lib/money";

const optionalText = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
);

export const partFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, copy.parts.errors.name)
    .max(160, copy.parts.errors.name),
  partNumber: optionalText,
  brand: optionalText,
  quantity: z
    .string()
    .trim()
    .min(1, copy.parts.errors.quantity)
    .refine((value) => parseQuantityMillis(value) !== null, {
      message: copy.parts.errors.quantity,
    }),
  unitCostDollars: z
    .string()
    .trim()
    .min(1, copy.parts.errors.unitCost)
    .refine((value) => {
      const cents = dollarsToCents(value);
      return cents !== null && cents >= 0;
    }, copy.parts.errors.unitCost),
  notes: optionalText,
});

export type PartFormValues = z.input<typeof partFormSchema>;
export type PartFormParsed = z.output<typeof partFormSchema>;

export function partToColumns(values: PartFormParsed) {
  const qtyMillis = parseQuantityMillis(values.quantity);
  const unitCostCents = dollarsToCents(values.unitCostDollars);
  if (qtyMillis === null || unitCostCents === null) {
    throw new Error("Invalid part values");
  }

  return {
    name: values.name,
    part_number: values.partNumber,
    brand: values.brand,
    quantity: formatQuantityFromMillis(qtyMillis),
    unit_cost_cents: unitCostCents,
    notes: values.notes,
  };
}

export function unitCostCentsToDollars(cents: number): string {
  return centsToDollarString(cents);
}
