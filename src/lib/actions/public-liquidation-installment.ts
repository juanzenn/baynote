"use server";

import { copy } from "@/lib/copy";
import { submitPublicInstallmentPayment } from "@/lib/public-liquidation-installment";
import { publicPaymentSubmitSchema } from "@/lib/validations/liquidations";

export async function submitInstallmentPaymentPublic(formData: FormData) {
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

  const shareToken = String(formData.get("shareToken") ?? "");
  const proof = formData.get("proof");
  if (!(proof instanceof File) || proof.size === 0) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const result = await submitPublicInstallmentPayment({
    shareToken,
    paymentMethodId: parsed.data.paymentMethodId,
    paymentReference: parsed.data.paymentReference,
    proofFile: proof,
  });

  if (!result.ok) {
    const key = result.error as keyof typeof copy.liquidations.public.errors;
    return {
      error:
        copy.liquidations.public.errors[key] ??
        copy.liquidations.public.errors.generic,
    };
  }

  return { success: copy.liquidations.public.submitted };
}
