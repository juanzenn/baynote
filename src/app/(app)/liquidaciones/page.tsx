import { LiquidationsClient } from "@/components/liquidations-client";
import { copy } from "@/lib/copy";
import {
  listOpenLiquidatableUnits,
  listRecentLiquidationBatches,
} from "@/lib/liquidations";
import { listEnabledPaymentMethods } from "@/lib/payment-methods";
import { getWorkshopProfile } from "@/lib/profile";
import { routes } from "@/lib/routes";
import { redirect } from "next/navigation";

export const metadata = { title: copy.liquidations.title };
export const dynamic = "force-dynamic";

export default async function LiquidacionesPage() {
  const profile = await getWorkshopProfile();
  if (!profile || profile.role !== "owner") {
    redirect(routes.home);
  }

  const [units, methods, batches] = await Promise.all([
    listOpenLiquidatableUnits(),
    listEnabledPaymentMethods(),
    listRecentLiquidationBatches(),
  ]);

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.appName}</p>
        <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.liquidations.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {copy.liquidations.subtitle}
        </p>
      </div>

      <div className="pt-6">
        <LiquidationsClient
          units={units}
          methods={methods}
          batches={batches}
        />
      </div>
    </div>
  );
}
