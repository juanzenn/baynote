import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { CajaSubnav } from "@/components/caja-subnav";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getCajaLedger, parseCajaPage } from "@/lib/caja";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";
import { cn } from "@/lib/utils";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.caja.title };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatMovementDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default async function CajaPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const params = await searchParams;
  const ledger = await getCajaLedger(parseCajaPage(params.page));

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.caja.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.caja.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.caja.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.caja.helper}
        </p>
      </div>

      <CajaSubnav />

      <div className="tick-frame border border-border bg-border">
        <div className="grid gap-2 bg-background px-4 py-5">
          <p
            className={cn(
              "stat-value text-4xl md:text-5xl",
              ledger.balanceCents < 0 && "text-destructive",
            )}
          >
            {formatUsd(ledger.balanceCents)}
          </p>
          <p className="section-label">{copy.caja.balance}</p>
        </div>
      </div>

      <section className="grid gap-3">
        <h2 className="section-label">{copy.caja.history}</h2>

        {ledger.totalCount === 0 ? (
          <EmptyState
            title={copy.caja.empty}
            description={copy.caja.emptyHint}
            action={{
              href: routes.liquidations,
              label: copy.nav.liquidations,
            }}
          />
        ) : (
          <>
            <ul className="grid gap-2">
              {ledger.movements.map((row) => {
                const credit = row.direction === "credit";
                const amountLabel = `${credit ? "+" : "−"}${formatUsd(row.amountCents)}`;
                return (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
                  >
                    <div className="grid min-w-0 gap-1">
                      <p className="font-medium">{copy.caja.kinds[row.kind]}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>{formatMovementDate(row.createdAt)}</span>
                        {row.liquidationId ? (
                          <Link
                            href={routes.liquidation(row.liquidationId)}
                            className="underline-offset-2 hover:underline"
                          >
                            {row.customerName
                              ? `${copy.caja.linkedLiquidation}: ${row.customerName}`
                              : copy.caja.linkedLiquidation}
                          </Link>
                        ) : (
                          <span>{copy.caja.noLinked}</span>
                        )}
                      </div>
                    </div>
                    <p
                      className={cn(
                        "numeric text-sm font-medium",
                        credit ? "text-emerald-700" : "text-destructive",
                      )}
                    >
                      {amountLabel}
                    </p>
                  </li>
                );
              })}
            </ul>

            {ledger.totalCount > ledger.pageSize ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {copy.caja.pageStatus(ledger.page, ledger.totalPages)}
                </p>
                <div className="flex gap-2">
                  {ledger.page <= 1 ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8"
                      disabled
                    >
                      {copy.caja.pagePrev}
                    </Button>
                  ) : (
                    <Button asChild variant="outline" className="h-8">
                      <Link href={routes.cajaPage(ledger.page - 1)}>
                        {copy.caja.pagePrev}
                      </Link>
                    </Button>
                  )}
                  {ledger.page >= ledger.totalPages ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8"
                      disabled
                    >
                      {copy.caja.pageNext}
                    </Button>
                  ) : (
                    <Button asChild variant="outline" className="h-8">
                      <Link href={routes.cajaPage(ledger.page + 1)}>
                        {copy.caja.pageNext}
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
