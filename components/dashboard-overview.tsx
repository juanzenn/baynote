import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { DashboardHeader } from "@/components/skeletons";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { copy } from "@/lib/copy";
import type { DashboardOverview } from "@/lib/dashboard";
import { routes } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export { DashboardHeader };

export function DashboardStats({ data }: { data: DashboardOverview }) {
  const cards = [
    {
      label: copy.dashboard.customers,
      value: data.activeCustomers,
    },
    {
      label: copy.dashboard.vehicles,
      value: data.activeVehicles,
    },
    {
      label: copy.dashboard.jobsThisMonth,
      value: data.completedThisMonth,
    },
    {
      label: copy.dashboard.upcomingService,
      value: data.upcomingDue,
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} size="sm">
          <CardHeader className="pb-0">
            <CardTitle className="text-muted-foreground font-normal">
              {card.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="numeric text-3xl font-medium tabular-nums">
              {card.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DashboardRecent({ data }: { data: DashboardOverview }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-medium">{copy.dashboard.recentTitle}</h2>
      {data.recentCompleted.length === 0 ? (
        <EmptyState
          title={copy.dashboard.recentEmpty}
          description={copy.dashboard.recentEmptyHint}
          action={{ href: routes.addWork, label: copy.dashboard.addWork }}
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.recentCompleted.map((job) => (
            <li key={job.id}>
              <Link
                href={routes.work(job.id)}
                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-muted/40"
              >
                <div className="min-w-0 grid gap-0.5">
                  <span className="font-medium">{job.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {job.vehicleLabel} · {job.customerName}
                  </span>
                </div>
                <div className="flex shrink-0 items-baseline gap-3 text-sm">
                  <span className="numeric text-muted-foreground">
                    {formatDateDisplay(job.date)}
                  </span>
                  <span className="numeric font-medium">{job.totalDisplay}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function DashboardOverviewView({ data }: { data: DashboardOverview }) {
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <DashboardHeader />
      <DashboardStats data={data} />
      <DashboardRecent data={data} />
    </div>
  );
}
