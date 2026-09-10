import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";

export const dynamic = "force-dynamic";

async function WorkshopName() {
  const profile = await getWorkshopProfile();
  return workshopDisplayName(profile);
}

export default function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AppShell
      workshopName={
        <Suspense fallback={<Skeleton className="inline-block h-4 w-28" />}>
          <WorkshopName />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
