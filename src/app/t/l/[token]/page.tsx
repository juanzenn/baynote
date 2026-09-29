import { notFound } from "next/navigation";

import { PublicLiquidationClient } from "@/components/public-liquidation-client";
import { copy } from "@/lib/copy";
import { getPublicSharedLiquidation } from "@/lib/public-liquidation";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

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
    <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col px-4 py-8 md:py-12">
      <PublicLiquidationClient liquidation={liquidation} />
    </div>
  );
}
