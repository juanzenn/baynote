import { Suspense } from "react";

import {
  DashboardStatStripFallback,
  DashboardRecentFallback,
  DashboardRecentSection,
  DashboardShell,
  DashboardStatStrip,
} from "@/components/dashboard-overview";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.dashboard.title };

export default function InicioPage() {
  return (
    <DashboardShell>
      <Suspense fallback={<DashboardStatStripFallback />}>
        <DashboardStatStrip />
      </Suspense>
      <Suspense fallback={<DashboardRecentFallback />}>
        <DashboardRecentSection />
      </Suspense>
    </DashboardShell>
  );
}
