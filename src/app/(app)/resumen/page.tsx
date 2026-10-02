import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { OweKindBadge } from "@/components/owe-kind-badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { parseCajaPage } from "@/lib/caja";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { getResumenView } from "@/lib/resumen";
import { routes } from "@/lib/routes";
import { requireWorkshop } from "@/lib/workshop";
import { cn } from "@/lib/utils";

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

function formatMovementDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default async function ResumenPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    redirect(routes.signIn);
  }

  const params = await searchParams;
  const view = await getResumenView(parseCajaPage(params.page));

  if (view.role === "member") {
    return (
      <div className="page-frame">
        <div className="grid gap-1">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.nav.resumenMember}
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            {copy.resumen.helperMember}
          </p>
        </div>

        <div className="grid gap-2 border border-border bg-border sm:grid-cols-2">
          <div className="grid gap-1 bg-background px-4 py-4">
            <p className="stat-value text-3xl md:text-4xl">
              {formatUsd(view.monthEarnedCents)}
            </p>
            <p className="section-label">{copy.resumen.monthEarned}</p>
          </div>
          <div className="grid gap-1 bg-background px-4 py-4">
            <p className="stat-value text-3xl md:text-4xl">
              {formatUsd(view.unpaidTotalCents)}
            </p>
            <p className="section-label">{copy.resumen.unpaid}</p>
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
                  className="flex flex-wrap items-center justify-between gap-3 border border-border px-3 py-2.5"
                >
                  <div className="grid min-w-0 gap-0.5">
                    <p className="truncate text-sm font-medium">{row.label}</p>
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

        <section className="grid gap-3">
          <h2 className="section-label">{copy.resumen.paid}</h2>
          {view.paid.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {copy.resumen.emptyPaid}
            </p>
          ) : (
            <ul className="grid gap-1.5">
              {view.paid.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-border/80 px-3 py-2"
                >
                  <div className="grid min-w-0 gap-0.5">
                    <p className="truncate text-sm font-medium">{row.label}</p>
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
          )}
        </section>
      </div>
    );
  }

  const { ledger } = view;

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
            {formatUsd(view.monthIncomeCents)}
          </p>
          <p className="section-label">{copy.resumen.monthIncome}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.unpaidMembersCents)}
          </p>
          <p className="section-label">{copy.resumen.unpaidMembers}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.unpaidProvidersCents + view.unpaidFreeCents)}
          </p>
          <p className="section-label">{copy.resumen.unpaidProviders}</p>
        </div>
      </div>

      {view.unpaidFreeCents > 0 ? (
        <p className="text-xs text-muted-foreground">
          {copy.resumen.unpaidFree}:{" "}
          <span className="numeric text-foreground">
            {formatUsd(view.unpaidFreeCents)}
          </span>{" "}
          (
          <Link
            href={routes.providerPay}
            className="underline-offset-2 hover:underline"
          >
            {copy.providers.nav.pay}
          </Link>
          )
        </p>
      ) : null}

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-label">{copy.resumen.movements}</h2>
          <Button asChild variant="outline" className="h-8">
            <Link href={routes.caja}>{copy.resumen.openCaja}</Link>
          </Button>
        </div>

        {ledger.totalCount === 0 ? (
          <EmptyState
            title={copy.resumen.movementsEmpty}
            description={copy.resumen.movementsEmptyHint}
            action={{
              href: routes.liquidations,
              label: copy.nav.liquidations,
            }}
          />
        ) : (
          <>
            <ul className="grid gap-1.5">
              {ledger.movements.map((row) => {
                const credit = row.direction === "credit";
                const amountLabel = `${credit ? "+" : "−"}${formatUsd(row.amountCents)}`;
                return (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-border/80 px-3 py-2"
                  >
                    <div className="grid min-w-0 gap-0.5">
                      <p className="truncate text-sm font-medium">
                        {copy.caja.kinds[row.kind]}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatMovementDate(row.createdAt)}
                        {row.customerName ? ` · ${row.customerName}` : ""}
                      </p>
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
                      <Link href={routes.resumenPage(ledger.page - 1)}>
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
                      <Link href={routes.resumenPage(ledger.page + 1)}>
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
