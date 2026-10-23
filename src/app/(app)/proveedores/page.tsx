import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { ProveedoresSubnav } from "@/components/proveedores-subnav";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { getProveedorRecentPaid } from "@/lib/owe-lines";
import { listProviders } from "@/lib/providers";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.providers.title };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatPaidDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
  }).format(new Date(iso));
}

export default async function ProveedoresPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const params = await searchParams;
  const includeArchived = params.archived === "1";
  const [providers, recent] = await Promise.all([
    listProviders({ includeArchived }),
    getProveedorRecentPaid(),
  ]);

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-start justify-between gap-3">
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
            {copy.providers.helper}
          </p>
        </div>
        <Button asChild>
          <Link href={routes.providerNew}>{copy.providers.add}</Link>
        </Button>
      </div>

      <ProveedoresSubnav />

      <div className="flex flex-wrap gap-2">
        {includeArchived ? (
          <Button asChild variant="outline" className="h-8">
            <Link href={routes.providers}>{copy.providers.hideArchived}</Link>
          </Button>
        ) : (
          <Button asChild variant="outline" className="h-8">
            <Link href={`${routes.providers}?archived=1`}>
              {copy.providers.showArchived}
            </Link>
          </Button>
        )}
      </div>

      {providers.length === 0 ? (
        <EmptyState
          title={copy.providers.empty}
          description={copy.providers.emptyHint}
          action={{
            href: routes.providerNew,
            label: copy.providers.add,
          }}
        />
      ) : (
        <ul className="grid gap-2">
          {providers.map((provider) => (
            <li key={provider.id}>
              <Link
                href={routes.providerEdit(provider.id)}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3 hover:bg-muted/40"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="truncate font-medium">{provider.name}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{copy.providers.kinds[provider.kind]}</span>
                    <span>
                      {copy.providers.enabledCount(
                        provider.enabledDestinationCount,
                      )}
                    </span>
                    {provider.status === "archived" ? (
                      <span>{copy.providers.archivedBadge}</span>
                    ) : null}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="grid gap-3">
        <h2 className="section-label">{copy.providers.recentPaid}</h2>
        {recent.recentPaid.length === 0 ? (
          <EmptyState
            title={copy.providers.recentPaidEmpty}
            description={copy.providers.recentPaidEmptyHint}
            action={{
              href: routes.providerPay,
              label: copy.providers.nav.pay,
            }}
          />
        ) : (
          <ul className="grid gap-2">
            {recent.recentPaid.map((row) => (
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
        )}
      </section>
    </div>
  );
}
