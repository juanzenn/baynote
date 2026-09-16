import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";
import { defaultSettingsSection } from "@/lib/settings-sections";
import { getWorkshopProfile } from "@/lib/profile";

export default async function SettingsIndexPage() {
  const profile = await getWorkshopProfile();
  const isOwner = (profile?.role ?? "owner") === "owner";
  redirect(routes.settingsSection(defaultSettingsSection(isOwner)));
}
