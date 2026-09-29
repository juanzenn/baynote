"use server";

import { copy } from "@/lib/copy";
import { submitPublicLiquidationPayment as submitRpc } from "@/lib/public-liquidation";
import { publicPaymentSubmitSchema } from "@/lib/validations/liquidations";

export async function submitLiquidationPaymentPublic(formData: FormData) {
  const shareToken = String(formData.get("shareToken") ?? "");
  const parsed = publicPaymentSubmitSchema.safeParse({
    paymentMethodId: String(formData.get("paymentMethodId") ?? ""),
    paymentReference: String(formData.get("paymentReference") ?? ""),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        copy.liquidations.public.errors.generic,
    };
  }

  const proof = formData.get("proof");
  if (!(proof instanceof File) || proof.size === 0) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const result = await submitRpc({
    shareToken,
    paymentMethodId: parsed.data.paymentMethodId,
    paymentReference: parsed.data.paymentReference,
    proofFile: proof,
  });

  if (!result.ok) {
    const map: Record<string, string> = {
      invalid: copy.liquidations.public.errors.generic,
      not_found: copy.liquidations.public.errors.not_found,
      not_accepting: copy.liquidations.public.errors.not_accepting,
      method: copy.liquidations.public.errors.method_invalid,
      reference: copy.liquidations.public.errors.reference,
      proof: copy.liquidations.public.errors.proof,
      config: copy.liquidations.public.errors.generic,
      generic: copy.liquidations.public.errors.generic,
    };
    return { error: map[result.error] ?? map.generic };
  }

  return { success: copy.liquidations.public.submitted };
}
