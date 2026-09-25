import { Suspense } from "react";

import {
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
      <DashboardStatStrip />
      <Suspense fallback={<DashboardRecentFallback />}>
        <DashboardRecentSection />
      </Suspense>
    </DashboardShell>
  );
}
