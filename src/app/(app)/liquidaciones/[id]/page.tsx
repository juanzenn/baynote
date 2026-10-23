import { notFound, redirect } from "next/navigation";

import { LiquidationDetailClient } from "@/components/liquidation-detail-client";
import { copy } from "@/lib/copy";
import { listEnabledPaymentMethods } from "@/lib/payment-methods";
import { getLiquidation } from "@/lib/liquidations";
import { getPaymentPlanForLiquidation } from "@/lib/payment-plans";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";
import { routes } from "@/lib/routes";
import { isOwnerRole, requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const liquidation = await getLiquidation(id).catch(() => null);
  return {
    title: liquidation
      ? `${copy.liquidations.title} · ${liquidation.customerName}`
      : copy.liquidations.title,
  };
}

export default async function LiquidacionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const { id } = await params;
  const [liquidation, methods, profile, paymentPlan] = await Promise.all([
    getLiquidation(id),
    listEnabledPaymentMethods(),
    getWorkshopProfile(),
    getPaymentPlanForLiquidation(id),
  ]);

  if (!liquidation) {
    notFound();
  }

  return (
    <div className="page-frame">
      <LiquidationDetailClient
        liquidation={liquidation}
        paymentMethods={methods}
        workshopName={workshopDisplayName(profile)}
        paymentPlan={paymentPlan}
        isOwner={isOwnerRole(auth.role)}
      />
    </div>
  );
}
