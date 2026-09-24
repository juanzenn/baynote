import { Suspense } from "react";

import {
  DashboardRecentFallback,
  DashboardRecentSection,
  DashboardShell,
  DashboardStatsFallback,
  DashboardStatsSection,
} from "@/components/dashboard-overview";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.dashboard.title };

export default function InicioPage() {
  return (
    <DashboardShell>
      <Suspense fallback={<DashboardStatsFallback />}>
        <DashboardStatsSection />
      </Suspense>
      <Suspense fallback={<DashboardRecentFallback />}>
        <DashboardRecentSection />
      </Suspense>
    </DashboardShell>
  );
}
