import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copy } from "@/lib/copy";
import { listDestinosMembers } from "@/lib/member-payment-methods";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.destinos.title };

export default async function DestinosPage() {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const members = await listDestinosMembers();

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.destinos.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.destinos.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.destinos.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.destinos.helper}
        </p>
      </div>

      <section className="grid gap-3">
        <h2 className="section-label">{copy.destinos.members}</h2>

        {members.length === 0 ? (
          <EmptyState
            title={copy.destinos.empty}
            description={copy.destinos.emptyHint}
            action={{
              href: routes.settingsSection("equipo"),
              label: copy.settings.sections.equipo,
            }}
          />
        ) : (
          <ul className="grid gap-2">
            {members.map((member) => {
              const name =
                member.displayName?.trim() ||
                copy.settings.displayNamePlaceholder;
              return (
                <li key={member.userId}>
                  <div className="flex flex-wrap items-center justify-between gap-3 border border-border px-4 py-3">
                    <div className="grid min-w-0 gap-1">
                      <p className="truncate font-medium">{name}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span>{copy.destinos.roles[member.role]}</span>
                        <span>
                          {member.enabledCount > 0
                            ? copy.destinos.enabledCount(member.enabledCount)
                            : copy.destinos.noneEnabled}
                        </span>
                      </div>
                    </div>
                    <Button asChild variant="outline" className="h-8">
                      <Link href={routes.destinoMember(member.userId)}>
                        {copy.destinos.configure}
                      </Link>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
