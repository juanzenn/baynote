import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { LiquidationStatusBadge } from "@/components/liquidation-status-badge";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";
import { listLiquidations } from "@/lib/liquidations";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.liquidations.title };
export default async function LiquidacionesPage() {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const liquidations = await listLiquidations();

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.appName}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.liquidations.title}
          </h1>
        </div>
        <Button asChild>
          <Link href={routes.liquidationNew}>{copy.liquidations.add}</Link>
        </Button>
      </div>

      {liquidations.length === 0 ? (
        <EmptyState
          title={copy.liquidations.empty}
          action={{ href: routes.liquidationNew, label: copy.liquidations.add }}
        />
      ) : (
        <ul className="grid gap-2">
          {liquidations.map((row) => (
            <li key={row.id}>
              <Link
                href={routes.liquidation(row.id)}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3 hover:bg-muted/40"
              >
                <div className="grid min-w-0 gap-1.5">
                  <p className="truncate font-medium">{row.customerName}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <LiquidationStatusBadge status={row.status} />
                    <span className="text-xs text-muted-foreground">
                      {row.unitCount} {copy.liquidations.lines.toLowerCase()}
                    </span>
                  </div>
                </div>
                <p className="numeric text-sm">
                  $
                  {centsToDollarString(
                    row.totalCents ?? row.attachedTotalCents,
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
