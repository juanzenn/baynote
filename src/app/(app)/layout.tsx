import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await getWorkshopProfile();

  return (
    <AppShell
      workshopName={workshopDisplayName(profile)}
      isOwner={(profile?.role ?? "owner") === "owner"}
    >
      {children}
    </AppShell>
  );
}
