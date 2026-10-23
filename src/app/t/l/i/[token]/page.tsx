import { notFound } from "next/navigation";

import { PublicInstallmentClient } from "@/components/public-installment-client";
import { copy } from "@/lib/copy";
import { getPublicSharedInstallment } from "@/lib/public-liquidation-installment";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const installment = await getPublicSharedInstallment(token).catch(() => null);
  return {
    title: installment
      ? `${copy.liquidations.public.installmentTitle} · ${installment.customerName ?? ""}`
      : copy.liquidations.public.installmentTitle,
  };
}

export default async function PublicInstallmentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const installment = await getPublicSharedInstallment(token);
  if (!installment) {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8">
      <PublicInstallmentClient installment={installment} />
    </div>
  );
}
