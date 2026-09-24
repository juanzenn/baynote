import {
  DashboardRecentFallback,
  DashboardShell,
  DashboardStatsFallback,
} from "@/components/dashboard-overview";

/**
 * Route transition: keep title + quick actions real; only stats/recent skeleton.
 */
export default function Loading() {
  return (
    <DashboardShell>
      <DashboardStatsFallback />
      <DashboardRecentFallback />
    </DashboardShell>
  );
}
