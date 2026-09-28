import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";
import { defaultSettingsSection } from "@/lib/settings-sections";
import { getWorkshopProfile } from "@/lib/profile";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export default async function SettingsIndexPage() {
  const profile = await getWorkshopProfile();
  const isOwner = (profile?.role ?? "owner") === "owner";
  redirect(routes.settingsSection(defaultSettingsSection(isOwner)));
}
