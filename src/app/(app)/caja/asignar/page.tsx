import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { AssignOweLineCard } from "@/components/assign-owe-line-card";
import { CajaSubnav } from "@/components/caja-subnav";
import { EmptyState } from "@/components/empty-state";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { getFreeOweBoard } from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.assignOwe.title };

export default async function CajaAssignPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const board = await getFreeOweBoard();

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
                  aria-label={copy.assignOwe.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.assignOwe.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.assignOwe.helper}
        </p>
      </div>

      <CajaSubnav />

      <section className="grid gap-3">
        <h2 className="section-label">{copy.assignOwe.title}</h2>
        {board.lines.length === 0 ? (
          <EmptyState
            title={copy.assignOwe.empty}
            description={copy.assignOwe.emptyHint}
            action={{
              href: routes.liquidations,
              label: copy.nav.liquidations,
            }}
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {board.lines.map((line) => (
              <AssignOweLineCard
                key={line.id}
                line={line}
                members={board.members}
                providers={board.providers}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
