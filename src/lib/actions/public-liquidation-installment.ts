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
  // Keep a File for the public helper; fall back if duck-typed Blob arrives.
  if (
    proof == null ||
    typeof proof === "string" ||
    typeof (proof as Blob).size !== "number" ||
    (proof as Blob).size === 0 ||
    typeof (proof as Blob).arrayBuffer !== "function"
  ) {
    return { error: copy.liquidations.public.errors.proof };
  }

  const proofBlob = proof as Blob & { name?: string; type: string };
  const proofFile =
    proof instanceof File
      ? proof
      : new File([proofBlob], "comprobante.jpg", {
          type: proofBlob.type || "image/jpeg",
        });

  const result = await submitPublicInstallmentPayment({
    shareToken,
    paymentMethodId: parsed.data.paymentMethodId,
    paymentReference: parsed.data.paymentReference,
    proofFile,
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
