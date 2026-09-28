import { type ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import {
  getDashboardCounts,
} from "@/lib/dashboard";
import { cn } from "@/lib/utils";

export async function DashboardStatStrip() {
  const counts = await getDashboardCounts();

  return <div className="tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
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
    <StatCell label={copy.dashboard.upcomingService}>
      <p className="stat-value text-4xl md:text-5xl">{counts.upcomingDue}</p>
    </StatCell>
  </div>

};

export function DashboardStatStripFallback() {
  return (
    <div className="tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
      <StatCell label={copy.dashboard.customers}>
        <Skeleton className="h-10 w-16 md:h-12" />
      </StatCell>
      <StatCell label={copy.dashboard.vehicles}>
        <Skeleton className="h-10 w-16 md:h-12" />
      </StatCell>
      <StatCell label={copy.dashboard.jobsThisMonth}>
        <Skeleton className="h-10 w-16 md:h-12" />
      </StatCell>
      <StatCell label={copy.dashboard.upcomingService}>
        <Skeleton className="h-10 w-16 md:h-12" />
      </StatCell>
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


