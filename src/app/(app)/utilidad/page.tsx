import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { UtilidadWithdrawForm } from "@/components/utilidad-withdraw-form";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getUtilidadView } from "@/lib/utilidad";
import { requireWorkshopOwner } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.utilidad.title };

function formatUsd(cents: number) {
  return `$${centsToDollarString(cents)}`;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default async function UtilidadPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const view = await getUtilidadView();

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.utilidad.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.utilidad.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.utilidad.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.utilidad.helper}
        </p>
      </div>

      <div className="grid gap-2 border border-border bg-border sm:grid-cols-3">
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.cajaBalanceCents)}
          </p>
          <p className="section-label">{copy.utilidad.balance}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.reservedCents)}
          </p>
          <p className="section-label">{copy.utilidad.reserved}</p>
        </div>
        <div className="grid gap-1 bg-background px-4 py-4">
          <p className="stat-value text-3xl md:text-4xl">
            {formatUsd(view.availableCents)}
          </p>
          <p className="section-label">{copy.utilidad.available}</p>
        </div>
      </div>

      <p className="max-w-xl text-xs text-muted-foreground">
        {copy.utilidad.partBaseNote}
      </p>

      <section className="grid gap-3 border border-border px-4 py-4">
        <h2 className="section-label">{copy.utilidad.withdraw}</h2>
        {view.availableCents <= 0 && view.destinations.length > 0 ? (
          <EmptyState
            title={copy.utilidad.emptyAvailable}
            description={copy.utilidad.emptyAvailableHint}
          />
        ) : (
          <UtilidadWithdrawForm
            availableCents={view.availableCents}
            destinations={view.destinations}
          />
        )}
      </section>

      {view.recentWithdrawals.length > 0 ? (
        <section className="grid gap-3">
          <h2 className="section-label">{copy.utilidad.recent}</h2>
          <ul className="grid gap-2">
            {view.recentWithdrawals.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-medium">
                    {copy.caja.kinds.utilidad_retiro}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(row.createdAt)}
                    {row.notes ? ` · ${row.notes}` : ""}
                  </p>
                </div>
                <p className="numeric text-sm font-medium text-muted-foreground">
                  −{formatUsd(row.amountCents)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
