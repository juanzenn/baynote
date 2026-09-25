import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";
import { buildPrimaryNav } from "@/lib/shell-nav";

export const dynamic = "force-dynamic";

/**
 * Await membership once (~cheap), then paint final chrome. No Suspense for
 * auth/nav — keep streaming for slow page data only.
 */
export default async function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await getWorkshopProfile();
  const isOwner = (profile?.role ?? "owner") === "owner";

  return (
    <AppShell
      workshopName={workshopDisplayName(profile)}
      navItems={buildPrimaryNav(isOwner)}
    >
      {children}
    </AppShell>
  );
}
