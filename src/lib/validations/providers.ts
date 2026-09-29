import { z } from "zod";

import { copy } from "@/lib/copy";
import { serviceProviderKinds } from "@/lib/economics-types";
import {
  paymentMethodFormSchema,
  paymentMethodToColumns,
  paymentMethodsRequireEnabledSchema,
} from "@/lib/validations/payment-methods";

export const serviceProviderKindSchema = z.enum(serviceProviderKinds);

export const providerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, copy.providers.errors.name)
      .max(120, copy.providers.errors.name),
    kind: serviceProviderKindSchema,
    notes: z.string().trim().max(2000, copy.providers.errors.notes),
    methods: z.array(paymentMethodFormSchema).min(1),
  })
  .superRefine((values, ctx) => {
    const batch = paymentMethodsRequireEnabledSchema.safeParse({
      methods: values.methods,
    });
    if (!batch.success) {
      for (const issue of batch.error.issues) {
        ctx.addIssue(issue);
      }
    }
  });

export type ProviderFormValues = z.infer<typeof providerFormSchema>;

export function providerToColumns(values: ProviderFormValues) {
  const notes = values.notes.trim();
  return {
    name: values.name.trim(),
    kind: values.kind,
    notes: notes === "" ? null : notes,
  };
}

export { paymentMethodToColumns };
