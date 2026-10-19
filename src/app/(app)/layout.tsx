import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";
import { buildShellNav } from "@/lib/shell-nav";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default async function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await getWorkshopProfile();

  return (
    <AppShell
      workshopName={workshopDisplayName(profile)}
      navEntries={buildShellNav(profile?.role ?? "owner")}
    >
      {children}
    </AppShell>
  );
}
