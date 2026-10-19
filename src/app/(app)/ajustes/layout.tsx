import type { ReactNode } from "react";

import { SettingsNav } from "@/components/settings-nav";
import { copy } from "@/lib/copy";
import { getSessionUser, getWorkshopProfile } from "@/lib/profile";
import { isOwnerRole } from "@/lib/workshop-roles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.settings.title };
export default async function SettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [profile, user] = await Promise.all([
    getWorkshopProfile(),
    getSessionUser(),
  ]);
  const isOwner = isOwnerRole(profile?.role ?? "owner");
  const email = user?.email ?? null;
  const needsDisplayName = profile?.needsDisplayName ?? false;

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-5">
      <div className="grid gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.settings.title}
        </h1>
        {email ? (
          <p className="numeric text-xs text-muted-foreground">
            {copy.settings.signedInAs} {email}
          </p>
        ) : null}
      </div>

      {needsDisplayName ? (
        <p className="border border-border bg-muted/40 px-4 py-3 text-sm">
          {copy.settings.displayNameRequired}
        </p>
      ) : null}

      <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:items-start">
        <SettingsNav isOwner={isOwner} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
