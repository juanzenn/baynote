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
import type { PayableOweKind } from "@/lib/economics-types";
import {
  getProveedorPayBoard,
  type ProveedorPayBoard,
  type ProveedorPayGroup,
} from "@/lib/owe-lines";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

export const instant = false;

export const metadata = { title: copy.providers.payTitle };

function groupsForKinds(
  groups: ProveedorPayGroup[],
  kinds: ReadonlySet<PayableOweKind>,
): ProveedorPayGroup[] {
  return groups
    .map((group) => {
      const unpaid = group.unpaid.filter((line) => kinds.has(line.kind));
      return {
        ...group,
        unpaid,
        unpaidTotalCents: unpaid.reduce(
          (sum, line) => sum + line.amountCents,
          0,
        ),
      };
    })
    .filter((group) => group.unpaid.length > 0);
}

function KindPaySection({
  title,
  kinds,
  board,
  sectionKey,
}: {
  title: string;
  kinds: ReadonlySet<PayableOweKind>;
  board: ProveedorPayBoard;
  sectionKey: string;
}) {
  const freeLines = board.freeLines.filter((line) => kinds.has(line.kind));
  const groups = groupsForKinds(board.groups, kinds);
  const empty = freeLines.length === 0 && groups.length === 0;

  return (
    <section className="grid gap-3">
      <h2 className="section-label">{title}</h2>
      {empty ? (
        <p className="text-sm text-muted-foreground">
          {copy.providers.sectionEmpty}
        </p>
      ) : (
        <div className="grid gap-3">
          {freeLines.length > 0 ? (
            <ProveedorFreePayBoard
              key={sectionKey}
              title={copy.providers.freeTitle}
              lines={freeLines}
              providers={board.providers}
              members={board.members}
            />
          ) : null}
          {groups.length > 0 ? (
            <ul className="grid gap-3">
              {groups.map((group) => (
                <ProveedorPayCard
                  key={`${sectionKey}-${group.providerId}`}
                  group={group}
                />
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}

export default async function ProveedoresPagarPage() {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const board = await getProveedorPayBoard();
  const empty = board.freeLines.length === 0 && board.groups.length === 0;
  const otherKinds = new Set<PayableOweKind>(
    [...board.freeLines, ...board.groups.flatMap((g) => g.unpaid)]
      .map((line) => line.kind)
      .filter(
        (kind): kind is PayableOweKind =>
          kind !== "part_delivery" && kind !== "part_markup",
      ),
  );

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
        <div className="grid gap-8">
          <KindPaySection
            title={copy.providers.deliverySection}
            sectionKey="delivery"
            kinds={new Set<PayableOweKind>(["part_delivery"])}
            board={board}
          />
          <KindPaySection
            title={copy.providers.markupSection}
            sectionKey="markup"
            kinds={new Set<PayableOweKind>(["part_markup"])}
            board={board}
          />
          {otherKinds.size > 0 ? (
            <KindPaySection
              title={copy.oweLines.kinds.labor}
              sectionKey="other"
              kinds={otherKinds}
              board={board}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
