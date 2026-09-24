import Link from "next/link";
import type { ReactNode } from "react";

import { DashboardQuickActions } from "@/components/dashboard-quick-actions";
import { EmptyState } from "@/components/empty-state";
import { SkeletonRecentActivityRows } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { StatStrip } from "@/components/stat-strip";
import { copy } from "@/lib/copy";
import {
  getDashboardRecent,
  getDashboardStats,
  type DashboardRecentJob,
  type DashboardStats,
} from "@/lib/dashboard";
import { routes } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="page-frame">
      <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
        {copy.dashboard.title}
      </h1>
      <DashboardQuickActions />
      {children}
    </div>
  );
}

const dashboardStatLabels = [
  copy.dashboard.customers,
  copy.dashboard.vehicles,
  copy.dashboard.jobsThisMonth,
  copy.dashboard.upcomingService,
] as const;

export function DashboardStatsFallback() {
  return (
    <div className="tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
      {dashboardStatLabels.map((label) => (
        <div key={label} className="grid gap-2 bg-background px-4 py-4">
          <Skeleton className="h-10 w-16 md:h-12" />
          <p className="section-label">{label}</p>
        </div>
      ))}
    </div>
  );
}

export function DashboardRecentFallback() {
  return (
    <section className="grid gap-0">
      <h2 className="heading-section border-b border-border pb-2">
        {copy.dashboard.recentTitle}
      </h2>
      <SkeletonRecentActivityRows />
    </section>
  );
}

export async function DashboardStatsSection() {
  const data = await getDashboardStats();
  return <DashboardStatsView data={data} />;
}

export async function DashboardRecentSection() {
  const recentCompleted = await getDashboardRecent();
  return <DashboardRecentView recentCompleted={recentCompleted} />;
}

function DashboardStatsView({ data }: { data: DashboardStats }) {
  const stats = [
    { label: copy.dashboard.customers, value: data.activeCustomers },
    { label: copy.dashboard.vehicles, value: data.activeVehicles },
    { label: copy.dashboard.jobsThisMonth, value: data.completedThisMonth },
    { label: copy.dashboard.upcomingService, value: data.upcomingDue },
  ];

  return <StatStrip items={stats} />;
}

function DashboardRecentView({
  recentCompleted,
}: {
  recentCompleted: DashboardRecentJob[];
}) {
  return (
    <section className="grid gap-0">
      <h2 className="heading-section border-b border-border pb-2">
        {copy.dashboard.recentTitle}
      </h2>
      {recentCompleted.length === 0 ? (
        <div className="pt-4">
          <EmptyState
            title={copy.dashboard.recentEmpty}
            description={copy.dashboard.recentEmptyHint}
            action={{ href: routes.addWork, label: copy.dashboard.addWork }}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border border-b border-border">
          {recentCompleted.map((job) => (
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
