import { Suspense } from "react";

import {
  DashboardHeader,
  DashboardRecent,
  DashboardStats,
} from "@/components/dashboard-overview";
import {
  DashboardRecentSkeleton,
  DashboardStatsSkeleton,
} from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { getDashboardOverview } from "@/lib/dashboard";

export const metadata = { title: copy.dashboard.title };
export const dynamic = "force-dynamic";

export default function InicioPage() {
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <DashboardHeader />
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStatsSection />
      </Suspense>
      <Suspense fallback={<DashboardRecentSkeleton />}>
        <DashboardRecentSection />
      </Suspense>
    </div>
  );
}

async function DashboardStatsSection() {
  const data = await getDashboardOverview();
  return <DashboardStats data={data} />;
}

async function DashboardRecentSection() {
  const data = await getDashboardOverview();
  return <DashboardRecent data={data} />;
}
