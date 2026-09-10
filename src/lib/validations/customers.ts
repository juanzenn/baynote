import { z } from "zod";

import { copy } from "@/lib/copy";

const optionalText = z.preprocess(
  (value) => (value == null ? "" : value),
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value)),
);

export const preferredContactValues = ["phone", "email", "either"] as const;

export const customerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, copy.customers.errors.name)
      .max(120, copy.customers.errors.name),
    phone: optionalText,
    email: optionalText.refine(
      (value) => value === null || z.string().email().safeParse(value).success,
      copy.customers.errors.email,
    ),
    address: optionalText,
    notes: optionalText,
    preferredContact: z.enum(preferredContactValues),
  })
  .superRefine((values, ctx) => {
    if (!values.phone && !values.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.customers.errors.phoneOrEmail,
        path: ["phone"],
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: copy.customers.errors.phoneOrEmail,
        path: ["email"],
      });
    }
  });

export type CustomerFormValues = z.input<typeof customerFormSchema>;
export type CustomerFormParsed = z.output<typeof customerFormSchema>;

export function customerToColumns(values: CustomerFormParsed) {
  return {
    name: values.name,
    phone: values.phone,
    email: values.email,
    address: values.address,
    notes: values.notes,
    preferred_contact: values.preferredContact,
  };
}
