import Link from "next/link";
import { redirect } from "next/navigation";

import { CreateLiquidationForm } from "@/components/create-liquidation-form";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { listCustomersWithFreeUnits } from "@/lib/liquidations";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

export const metadata = { title: copy.liquidations.createTitle };
export const dynamic = "force-dynamic";

export default async function NuevaLiquidacionPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const customers = await listCustomersWithFreeUnits();

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.liquidations.title}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.liquidations.createTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.liquidations.createHint}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={routes.liquidations}>{copy.liquidations.back}</Link>
        </Button>
      </div>

      {customers.length === 0 ? (
        <EmptyState title={copy.liquidations.emptyFree} />
      ) : (
        <CreateLiquidationForm customers={customers} />
      )}
    </div>
  );
}
