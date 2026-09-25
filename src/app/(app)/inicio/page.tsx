import { Suspense } from "react";

import {
  DashboardRecentFallback,
  DashboardRecentSection,
  DashboardShell,
  DashboardStatStrip,
} from "@/components/dashboard-overview";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.dashboard.title };

/**
 * Title + quick actions sync. Cheap counts await with the page shell.
 * Suspense only for upcoming (heavy) and recent activity.
 */
export default function InicioPage() {
  return (
    <DashboardShell>
      <DashboardStatStrip />
      <Suspense fallback={<DashboardRecentFallback />}>
        <DashboardRecentSection />
      </Suspense>
    </DashboardShell>
  );
}
