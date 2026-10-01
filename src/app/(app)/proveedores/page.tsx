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
import { listProviders } from "@/lib/providers";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.providers.title };

export default async function ProveedoresPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const params = await searchParams;
  const includeArchived = params.archived === "1";
  const providers = await listProviders({ includeArchived });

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
    </div>
  );
}
