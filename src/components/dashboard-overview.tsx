import Link from "next/link";

import { DashboardQuickActions } from "@/components/dashboard-quick-actions";
import { EmptyState } from "@/components/empty-state";
import { StatStrip } from "@/components/stat-strip";
import { copy } from "@/lib/copy";
import type { DashboardOverview } from "@/lib/dashboard";
import { routes } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export function DashboardOverviewView({ data }: { data: DashboardOverview }) {
  const stats = [
    { label: copy.dashboard.customers, value: data.activeCustomers },
    { label: copy.dashboard.vehicles, value: data.activeVehicles },
    { label: copy.dashboard.jobsThisMonth, value: data.completedThisMonth },
    { label: copy.dashboard.upcomingService, value: data.upcomingDue },
  ];

  return (
    <div className="page-frame">
      <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
        {copy.dashboard.title}
      </h1>

      <DashboardQuickActions />

      <StatStrip items={stats} />

      <section className="grid gap-0">
        <h2 className="heading-section border-b border-border pb-2">
          {copy.dashboard.recentTitle}
        </h2>
        {data.recentCompleted.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              title={copy.dashboard.recentEmpty}
              description={copy.dashboard.recentEmptyHint}
              action={{ href: routes.addWork, label: copy.dashboard.addWork }}
            />
          </div>
        ) : (
          <ul className="divide-y divide-border border-b border-border">
            {data.recentCompleted.map((job) => (
              <li key={job.id}>
                <Link
                  href={routes.work(job.id)}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-1 py-2.5 hover:bg-muted/50"
                >
                  <div className="grid min-w-0 gap-0.5">
                    <span className="font-bold">{job.title}</span>
                    <span className="text-sm text-muted-foreground">
                      {job.vehicleLabel} · {job.customerName}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-4 text-sm">
                    <span className="numeric text-muted-foreground">
                      {formatDateDisplay(job.date)}
                    </span>
                    <span className="numeric font-medium">
                      {job.totalDisplay}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
