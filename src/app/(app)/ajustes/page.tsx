import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";
import { defaultSettingsSection } from "@/lib/settings-sections";
import { getWorkshopProfile } from "@/lib/profile";
import { isOwnerRole } from "@/lib/workshop-roles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default async function SettingsIndexPage() {
  const profile = await getWorkshopProfile();
  const isOwner = isOwnerRole(profile?.role ?? "owner");
  redirect(routes.settingsSection(defaultSettingsSection(isOwner)));
}
