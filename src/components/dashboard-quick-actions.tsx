import Link from "next/link";

import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const actions = [
  {
    href: routes.customerNew,
    label: copy.dashboard.addCustomer,
    index: "01",
  },
  {
    href: routes.customers,
    label: copy.dashboard.addVehicle,
    hint: copy.dashboard.addVehicleHint,
    index: "02",
  },
  {
    href: routes.addWork,
    label: copy.dashboard.addWork,
    index: "03",
  },
] as const;

/**
 * Large thumb-friendly entry points on Inicio. Solid bordered tiles (not the
 * old header outline/primary buttons) so cliente / vehículo / trabajo are easy
 * to hit on a phone.
 */
export function DashboardQuickActions({ className }: { className?: string }) {
  return (
    <section
      aria-label={copy.dashboard.quickActions}
      className={cn(
        "tick-frame grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-3",
        className,
      )}
    >
      {actions.map((action) => (
        <Link
          key={action.label}
          href={action.href}
          className="grid min-h-28 content-between gap-3 bg-background px-4 py-5 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span className="section-label numeric">{action.index}</span>
          <span className="grid gap-1">
            <span className="heading-section text-base leading-snug">
              {action.label}
            </span>
            {"hint" in action && action.hint ? (
              <span className="text-xs leading-snug text-muted-foreground">
                {action.hint}
              </span>
            ) : null}
          </span>
        </Link>
      ))}
    </section>
  );
}
