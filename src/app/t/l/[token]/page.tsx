import { notFound } from "next/navigation";

import { PublicLiquidationClient } from "@/components/public-liquidation-client";
import { copy } from "@/lib/copy";
import { getPublicSharedLiquidation } from "@/lib/public-liquidation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const liquidation = await getPublicSharedLiquidation(token);
  return {
    title: liquidation
      ? copy.liquidations.public.title
      : copy.liquidations.public.errors.not_found,
  };
}

export default async function PublicLiquidationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const liquidation = await getPublicSharedLiquidation(token);

  if (!liquidation) {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <PublicLiquidationClient liquidation={liquidation} />
    </div>
  );
}
