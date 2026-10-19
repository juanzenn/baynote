import { redirect } from "next/navigation";

import {
  AccountSignOutSection,
  DisplayNameForm,
  PasswordForm,
  WorkshopForm,
} from "@/components/settings-forms";
import { LaborRolesSection } from "@/components/labor-roles-settings";
import { PaymentMethodsSettings } from "@/components/payment-methods-settings";
import { TeamSection } from "@/components/team-settings";
import { getActiveInvite, listTeamMembers } from "@/lib/actions/team";
import { listLaborRoles } from "@/lib/labor-roles";
import { listWorkshopPaymentMethods } from "@/lib/payment-methods";
import { routes } from "@/lib/routes";
import {
  canAccessSettingsSection,
  defaultSettingsSection,
  isSettingsSectionId,
  type SettingsSectionId,
} from "@/lib/settings-sections";
import { getSessionUser, getWorkshopProfile } from "@/lib/profile";
import { isOwnerRole } from "@/lib/workshop-roles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default async function SettingsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section: rawSection } = await params;
  const [profile, user] = await Promise.all([
    getWorkshopProfile(),
    getSessionUser(),
  ]);
  const isOwner = isOwnerRole(profile?.role ?? "owner");
  const fallback = routes.settingsSection(defaultSettingsSection(isOwner));

  if (!isSettingsSectionId(rawSection)) {
    redirect(fallback);
  }

  const section: SettingsSectionId = rawSection;
  if (!canAccessSettingsSection(section, isOwner)) {
    redirect(fallback);
  }

  const resolvedProfile = profile ?? {
    id: user?.id ?? "unknown",
    workshopId: "unknown",
    role: "owner" as const,
    displayName: null,
    workshopName: null,
    partsMarkupBps: 0,
    defaultLaborRateCents: 0,
    needsDisplayName: true,
  };

  if (section === "taller") {
    const laborRoles = await listLaborRoles({ includeArchived: true });
    return (
      <div className="grid gap-5">
        <WorkshopForm index="01" profile={resolvedProfile} />
        <LaborRolesSection index="02" roles={laborRoles} />
      </div>
    );
  }

  if (section === "pagos") {
    const methods = await listWorkshopPaymentMethods();
    return (
      <div className="grid gap-5">
        <PaymentMethodsSettings index="01" methods={methods} />
      </div>
    );
  }

  if (section === "equipo") {
    const [membersResult, inviteResult] = await Promise.all([
      listTeamMembers(),
      getActiveInvite(),
    ]);
    const members =
      membersResult && "members" in membersResult ? membersResult.members : [];
    const activeInviteExpiresAt =
      inviteResult && "invite" in inviteResult && inviteResult.invite
        ? inviteResult.invite.expiresAt
        : null;

    return (
      <div className="grid gap-5">
        <TeamSection
          workshopId={resolvedProfile.workshopId}
          members={members}
          activeInviteExpiresAt={activeInviteExpiresAt}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <DisplayNameForm
        index="01"
        displayName={resolvedProfile.displayName}
      />
      <PasswordForm index="02" />
      <AccountSignOutSection index="03" />
    </div>
  );
}
