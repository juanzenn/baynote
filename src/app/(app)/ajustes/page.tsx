import { SettingsForms } from "@/components/settings-forms";
import { getActiveInvite, listTeamMembers } from "@/lib/actions/team";
import { copy } from "@/lib/copy";
import { listLaborRoles } from "@/lib/labor-roles";
import { getSessionUser, getWorkshopProfile } from "@/lib/profile";

export const metadata = { title: copy.settings.title };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [profile, user, laborRoles] = await Promise.all([
    getWorkshopProfile(),
    getSessionUser(),
    listLaborRoles({ includeArchived: true }),
  ]);

  const isOwner = profile?.role === "owner";
  const [membersResult, inviteResult] = isOwner
    ? await Promise.all([listTeamMembers(), getActiveInvite()])
    : [{ members: [] }, { invite: null }];

  const members =
    membersResult && "members" in membersResult ? membersResult.members : [];
  const activeInviteExpiresAt =
    inviteResult && "invite" in inviteResult && inviteResult.invite
      ? inviteResult.invite.expiresAt
      : null;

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
      members={members}
      activeInviteExpiresAt={activeInviteExpiresAt}
      laborRoles={laborRoles}
    />
  );
}
