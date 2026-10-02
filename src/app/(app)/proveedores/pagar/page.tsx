import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { ProveedorFreePayBoard } from "@/components/proveedor-free-pay-board";
import { ProveedorPayCard } from "@/components/proveedor-pay-card";
import { ProveedoresSubnav } from "@/components/proveedores-subnav";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { getProveedorPayBoard } from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.providers.payTitle };

export default async function ProveedoresPagarPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const board = await getProveedorPayBoard();
  const empty = board.freeLines.length === 0 && board.groups.length === 0;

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

      {empty ? (
        <EmptyState
          title={copy.providers.payEmpty}
          description={copy.providers.payEmptyHint}
          action={{
            href: routes.liquidations,
            label: copy.nav.liquidations,
          }}
        />
      ) : (
        <div className="grid gap-6">
          {board.freeLines.length > 0 ? (
            <section className="grid gap-3">
              <h2 className="section-label">{copy.providers.freeTitle}</h2>
              <ProveedorFreePayBoard
                lines={board.freeLines}
                providers={board.providers}
                members={board.members}
              />
            </section>
          ) : null}

          {board.groups.length > 0 ? (
            <section className="grid gap-3">
              <h2 className="section-label">{copy.providers.unpaid}</h2>
              <ul className="grid gap-3">
                {board.groups.map((group) => (
                  <ProveedorPayCard key={group.providerId} group={group} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
