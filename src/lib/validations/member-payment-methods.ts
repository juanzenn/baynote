import { z } from "zod";

import { copy } from "@/lib/copy";
import { paymentMethodsBatchSchema } from "@/lib/validations/payment-methods";

export const memberPaymentMethodsSchema = z.object({
  memberUserId: z.string().uuid(copy.destinos.errors.member),
  methods: paymentMethodsBatchSchema.shape.methods,
});

export type MemberPaymentMethodsValues = z.infer<
  typeof memberPaymentMethodsSchema
>;
