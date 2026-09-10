import { Suspense } from "react";

import { SettingsForms } from "@/components/settings-forms";
import { SettingsPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { getSessionUser, getWorkshopProfile } from "@/lib/profile";

export const metadata = { title: copy.settings.title };
export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsPageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const [profile, user] = await Promise.all([
    getWorkshopProfile(),
    getSessionUser(),
  ]);

  return (
    <SettingsForms
      profile={
        profile ?? {
          id: user?.id ?? "unknown",
          workshopName: null,
          partsMarkupBps: 0,
          defaultLaborRateCents: 0,
        }
      }
      email={user?.email ?? null}
    />
  );
}
