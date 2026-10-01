import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { OweKindBadge } from "@/components/owe-kind-badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { getResumenView } from "@/lib/resumen";
import { routes } from "@/lib/routes";
import { requireWorkshop } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.resumen.title };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
  }).format(new Date(iso));
}

export default async function ResumenPage() {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    redirect(routes.signIn);
  }

  const view = await getResumenView();

  if (view.role === "member") {
    return (
      <div className="page-frame">
        <div className="grid gap-1">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.resumen.title}
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            {copy.resumen.helperMember}
          </p>
        </div>

        <div className="grid gap-2 border border-border bg-border sm:grid-cols-2">
          <div className="grid gap-1 bg-background px-4 py-4">
            <p className="stat-value text-3xl md:text-4xl">
              {formatUsd(view.unpaidTotalCents)}
            </p>
            <p className="section-label">{copy.resumen.unpaid}</p>
          </div>
          <div className="grid gap-1 bg-background px-4 py-4">
            <p className="stat-value text-3xl md:text-4xl">
              {formatUsd(view.paidTotalCents)}
            </p>
            <p className="section-label">{copy.resumen.paid}</p>
          </div>
        </div>

        <section className="grid gap-3">
          <h2 className="section-label">{copy.resumen.unpaid}</h2>
          {view.unpaid.length === 0 ? (
            <EmptyState
              title={copy.resumen.emptyMember}
              description={copy.resumen.emptyMemberHint}
            />
          ) : (
            <ul className="grid gap-2">
              {view.unpaid.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
                >
                  <div className="grid min-w-0 gap-1">
                    <p className="font-medium">{row.label}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <OweKindBadge kind={row.kind} />
                      {row.customerName ? (
                        <span>· {row.customerName}</span>
                      ) : null}
                    </div>
                  </div>
                  <p className="numeric text-sm font-medium">
                    {formatUsd(row.amountCents)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {view.paid.length > 0 ? (
          <section className="grid gap-3">
            <h2 className="section-label">{copy.resumen.paid}</h2>
            <ul className="grid gap-2">
              {view.paid.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
                >
                  <div className="grid min-w-0 gap-1">
                    <p className="font-medium">{row.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.paidAt ? formatDate(row.paidAt) : null}
                      {row.customerName ? ` · ${row.customerName}` : ""}
                    </p>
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

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.resumen.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.resumen.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.resumen.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.resumen.helperOwner}
        </p>
      </div>

      <div className="grid gap-2 border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.cajaBalanceCents)}
          </p>
          <p className="section-label">{copy.resumen.cajaBalance}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.unpaidPayablesCents)}
          </p>
          <p className="section-label">{copy.resumen.unpaidPayables}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.utilidadWithdrawnCents)}
          </p>
          <p className="section-label">{copy.resumen.utilidadWithdrawn}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.paidMembersCents)}
          </p>
          <p className="section-label">{copy.resumen.paidMembers}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.paidProvidersCents)}
          </p>
          <p className="section-label">{copy.resumen.paidProviders}</p>
        </div>
      </div>

      <section className="grid gap-3 border border-border px-4 py-4">
        <h2 className="section-label">{copy.resumen.partsVsProfit}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-1">
            <p className="numeric text-2xl font-medium">
              {formatUsd(view.partsCents)}
            </p>
            <p className="text-sm text-muted-foreground">
              {copy.resumen.parts}
            </p>
          </div>
          <div className="grid gap-1">
            <p className="numeric text-2xl font-medium">
              {formatUsd(view.profitCents)}
            </p>
            <p className="text-sm text-muted-foreground">
              {copy.resumen.profit}
            </p>
          </div>
        </div>
        <ul className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
          <li>
            {copy.oweLines.kinds.part_base}:{" "}
            <span className="numeric text-foreground">
              {formatUsd(view.kindTotals.partBaseCents)}
            </span>
          </li>
          <li>
            {copy.oweLines.kinds.labor}:{" "}
            <span className="numeric text-foreground">
              {formatUsd(view.kindTotals.laborCents)}
            </span>
          </li>
          <li>
            {copy.oweLines.kinds.part_markup}:{" "}
            <span className="numeric text-foreground">
              {formatUsd(view.kindTotals.partMarkupCents)}
            </span>
          </li>
          <li>
            {copy.oweLines.kinds.part_delivery}:{" "}
            <span className="numeric text-foreground">
              {formatUsd(view.kindTotals.partDeliveryCents)}
            </span>
          </li>
        </ul>
      </section>

      <section className="grid gap-3">
        <h2 className="section-label">{copy.resumen.shopRecovery}</h2>
        {view.shopRecovery.length === 0 ? (
          <EmptyState
            title={copy.resumen.shopRecoveryEmpty}
            description={copy.resumen.shopRecoveryEmptyHint}
          />
        ) : (
          <ul className="grid gap-2">
            {view.shopRecovery.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">{row.label}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <OweKindBadge kind={row.kind} />
                    <span>{copy.oweLines.status.shop}</span>
                    {row.customerName ? <span>· {row.customerName}</span> : null}
                    {row.liquidationId ? (
                      <Link
                        href={routes.liquidation(row.liquidationId)}
                        className="underline-offset-2 hover:underline"
                      >
                        {copy.caja.linkedLiquidation}
                      </Link>
                    ) : null}
                  </div>
                </div>
                <p className="numeric text-sm font-medium">
                  {formatUsd(row.amountCents)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {view.recentPaid.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="section-label">{copy.resumen.recentPaid}</h2>
          <ul className="grid gap-2">
            {view.recentPaid.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">{row.label}</p>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {row.assigneeKind === "provider"
                        ? (row.providerName ?? copy.nav.providers)
                        : (row.memberName ?? copy.oweLines.unnamedMember)}
                    </span>
                    {row.paidAt ? <span>{formatDate(row.paidAt)}</span> : null}
                    {row.customerName ? (
                      <span>· {row.customerName}</span>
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
