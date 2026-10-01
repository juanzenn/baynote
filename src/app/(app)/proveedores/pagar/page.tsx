import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { ProveedorPayCard } from "@/components/proveedor-pay-card";
import { ProveedoresSubnav } from "@/components/proveedores-subnav";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { getProveedorPayBoard } from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.providers.payTitle };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatPaidDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
  }).format(new Date(iso));
}

export default async function ProveedoresPagarPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const board = await getProveedorPayBoard();

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.providers.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.providers.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.providers.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.providers.payHelper}
        </p>
      </div>

      <ProveedoresSubnav />

      <section className="grid gap-3">
        <h2 className="section-label">{copy.providers.unpaid}</h2>
        {board.groups.length === 0 ? (
          <EmptyState
            title={copy.providers.payEmpty}
            description={copy.providers.payEmptyHint}
            action={{
              href: routes.cajaAssign,
              label: copy.cajaNav.assign,
            }}
          />
        ) : (
          <ul className="grid gap-3">
            {board.groups.map((group) => (
              <ProveedorPayCard key={group.providerId} group={group} />
            ))}
          </ul>
        )}
      </section>

      {board.recentPaid.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="section-label">{copy.providers.recentPaid}</h2>
          <ul className="grid gap-2">
            {board.recentPaid.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">{row.label}</p>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{row.providerName ?? copy.providers.title}</span>
                    {row.paidAt ? (
                      <span>{formatPaidDate(row.paidAt)}</span>
                    ) : null}
                    {row.liquidationId ? (
                      <Link
                        href={routes.liquidation(row.liquidationId)}
                        className="underline-offset-2 hover:underline"
                      >
                        {row.customerName ?? copy.caja.linkedLiquidation}
                      </Link>
                    ) : null}
                  </div>
                </div>
                <p className="numeric text-sm font-medium text-muted-foreground">
                  {formatUsd(row.amountCents)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
