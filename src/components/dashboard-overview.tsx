import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { DashboardQuickActions } from "@/components/dashboard-quick-actions";
import { EmptyState } from "@/components/empty-state";
import { SkeletonRecentActivityRows } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import {
  getDashboardCounts,
  getDashboardRecent,
  getDashboardUpcomingDue,
  type DashboardCounts,
  type DashboardRecentJob,
} from "@/lib/dashboard";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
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

function StatCell({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2 bg-background px-4 py-4", className)}>
      {children}
      <p className="section-label">{label}</p>
    </div>
  );
}

function UpcomingStatFallback() {
  return (
    <StatCell label={copy.dashboard.upcomingService}>
      <Skeleton className="h-10 w-16 md:h-12" />
    </StatCell>
  );
}

async function UpcomingStatCell() {
  const upcomingDue = await getDashboardUpcomingDue();
  return (
    <StatCell label={copy.dashboard.upcomingService}>
      <p className="stat-value text-4xl md:text-5xl">{upcomingDue}</p>
    </StatCell>
  );
}

/** Cheap counts awaited; only upcoming streams (heavy query). */
export async function DashboardStatStrip() {
  const counts = await getDashboardCounts();
  return <DashboardStatStripView counts={counts} />;
}

function DashboardStatStripView({ counts }: { counts: DashboardCounts }) {
  return (
    <div className="tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
      <StatCell label={copy.dashboard.customers}>
        <p className="stat-value text-4xl md:text-5xl">
          {counts.activeCustomers}
        </p>
      </StatCell>
      <StatCell label={copy.dashboard.vehicles}>
        <p className="stat-value text-4xl md:text-5xl">
          {counts.activeVehicles}
        </p>
      </StatCell>
      <StatCell label={copy.dashboard.jobsThisMonth}>
        <p className="stat-value text-4xl md:text-5xl">
          {counts.completedThisMonth}
        </p>
      </StatCell>
      <Suspense fallback={<UpcomingStatFallback />}>
        <UpcomingStatCell />
      </Suspense>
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

export async function DashboardRecentSection() {
  const recentCompleted = await getDashboardRecent();
  return <DashboardRecentView recentCompleted={recentCompleted} />;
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
