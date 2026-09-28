import type { ReactNode } from "react";

import { DashboardQuickActions } from "@/components/dashboard-overview/quick-actions";
import { copy } from "@/lib/copy";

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
