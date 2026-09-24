import { Suspense, type ReactNode } from "react";

import { AppShell, ShellPrimaryNav } from "@/components/app-shell";
import { copy } from "@/lib/copy";
import { getWorkshopProfile, workshopDisplayName } from "@/lib/profile";

export const dynamic = "force-dynamic";

/**
 * Chrome paints immediately. Profile (name + owner nav) streams in via Suspense
 * so page children (e.g. Inicio quick actions) are not blocked on membership.
 */
export default function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AppShell
      workshopName={
        <Suspense fallback={copy.nav.untitledWorkshop}>
          <WorkshopName />
        </Suspense>
      }
      desktopNav={
        <Suspense
          fallback={<ShellPrimaryNav isOwner={false} variant="desktop" />}
        >
          <WorkshopDesktopNav />
        </Suspense>
      }
      mobileNav={
        <Suspense
          fallback={<ShellPrimaryNav isOwner={false} variant="mobile" />}
        >
          <WorkshopMobileNav />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function WorkshopName() {
  const profile = await getWorkshopProfile();
  return <>{workshopDisplayName(profile)}</>;
}

async function WorkshopDesktopNav() {
  const profile = await getWorkshopProfile();
  const isOwner = (profile?.role ?? "owner") === "owner";
  return <ShellPrimaryNav isOwner={isOwner} variant="desktop" />;
}

async function WorkshopMobileNav() {
  const profile = await getWorkshopProfile();
  const isOwner = (profile?.role ?? "owner") === "owner";
  return <ShellPrimaryNav isOwner={isOwner} variant="mobile" />;
}
