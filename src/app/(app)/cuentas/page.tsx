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
import { listCuentasMembers } from "@/lib/member-payment-methods";
import { routes } from "@/lib/routes";
import { isOwnerRole, requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.cuentas.title };

export default async function CuentasPage() {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const members = await listCuentasMembers();
  const viewerIsOwner = isOwnerRole(auth.role);

  return (
    <div className="page-frame">
      <div className="grid gap-1">
        <p className="section-label">{copy.nav.finances}</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.cuentas.title}
          </h1>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={copy.cuentas.helperTooltip}
                >
                  <CircleHelp className="size-4" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left">
                {copy.cuentas.helperTooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="max-w-xl text-sm text-muted-foreground">
          {copy.cuentas.helper}
        </p>
      </div>

      <section className="grid gap-3">
        <h2 className="section-label">{copy.cuentas.members}</h2>

        {members.length === 0 ? (
          <EmptyState
            title={copy.cuentas.empty}
            description={copy.cuentas.emptyHint}
            action={
              viewerIsOwner
                ? {
                    href: routes.settingsSection("equipo"),
                    label: copy.settings.sections.equipo,
                  }
                : undefined
            }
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
                        <span>{copy.cuentas.roles[member.role]}</span>
                        {member.usesWorkshopPagos ? (
                          <span>{copy.cuentas.ownerUsesPagos}</span>
                        ) : (
                          <span>
                            {member.enabledCount > 0
                              ? copy.cuentas.enabledCount(member.enabledCount)
                              : copy.cuentas.noneEnabled}
                          </span>
                        )}
                      </div>
                    </div>
                    {member.usesWorkshopPagos ? (
                      viewerIsOwner ? (
                        <Button asChild variant="outline" className="h-8">
                          <Link href={routes.settingsSection("pagos")}>
                            {copy.cuentas.openPagos}
                          </Link>
                        </Button>
                      ) : null
                    ) : (
                      <Button asChild variant="outline" className="h-8">
                        <Link href={routes.cuentaMember(member.userId)}>
                          {copy.cuentas.configure}
                        </Link>
                      </Button>
                    )}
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
