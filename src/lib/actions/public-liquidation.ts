"use server";

import { copy } from "@/lib/copy";
import { submitPublicLiquidationPayment as submitRpc } from "@/lib/public-liquidation";
import { publicPaymentSubmitSchema } from "@/lib/validations/liquidations";

export async function submitLiquidationPaymentPublic(
  shareToken: string,
  input: unknown,
) {
  const parsed = publicPaymentSubmitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        copy.liquidations.public.errors.generic,
    };
  }

  const result = await submitRpc({
    shareToken,
    paymentMethodId: parsed.data.paymentMethodId,
    paymentReference: parsed.data.paymentReference,
  });

  if (!result.ok) {
    const map: Record<string, string> = {
      invalid: copy.liquidations.public.errors.generic,
      not_found: copy.liquidations.public.errors.not_found,
      not_accepting: copy.liquidations.public.errors.not_accepting,
      method: copy.liquidations.public.errors.method_invalid,
      reference: copy.liquidations.public.errors.reference,
      config: copy.liquidations.public.errors.generic,
      generic: copy.liquidations.public.errors.generic,
    };
    return { error: map[result.error] ?? map.generic };
  }

  return { success: copy.liquidations.public.submitted };
}
