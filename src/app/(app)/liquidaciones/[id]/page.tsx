import { notFound, redirect } from "next/navigation";

import { LiquidationDetailClient } from "@/components/liquidation-detail-client";
import { copy } from "@/lib/copy";
import { listEnabledPaymentMethods } from "@/lib/payment-methods";
import { getLiquidation } from "@/lib/liquidations";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

export const dynamic = "force-dynamic";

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
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const { id } = await params;
  const [liquidation, methods] = await Promise.all([
    getLiquidation(id),
    listEnabledPaymentMethods(),
  ]);

  if (!liquidation) {
    notFound();
  }

  return (
    <div className="page-frame">
      <LiquidationDetailClient
        liquidation={liquidation}
        hasEnabledMethods={methods.length > 0}
      />
    </div>
  );
}
