import { SettingsForms } from "@/components/settings-forms";
import { copy } from "@/lib/copy";
import { getSessionUser, getWorkshopProfile } from "@/lib/profile";

export const metadata = { title: copy.settings.title };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [profile, user] = await Promise.all([
    getWorkshopProfile(),
    getSessionUser(),
  ]);

  return (
    <SettingsForms
      profile={
        profile ?? {
          id: user?.id ?? "unknown",
          workshopId: "unknown",
          role: "owner",
          displayName: null,
          workshopName: null,
          partsMarkupBps: 0,
          defaultLaborRateCents: 0,
          needsDisplayName: true,
        }
      }
      email={user?.email ?? null}
    />
  );
}
