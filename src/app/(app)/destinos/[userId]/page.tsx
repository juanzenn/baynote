import { notFound, redirect } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { MemberDestinosForm } from "@/components/member-destinos-form";
import { copy } from "@/lib/copy";
import {
  getDestinosMember,
  listMemberPaymentMethods,
} from "@/lib/member-payment-methods";
import { routes } from "@/lib/routes";
import { requireWorkshopOwner } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.destinos.memberTitle };

export default async function DestinoMemberPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const auth = await requireWorkshopOwner();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const { userId } = await params;
  const [member, methods] = await Promise.all([
    getDestinosMember(userId),
    listMemberPaymentMethods(userId),
  ]);

  if (!member) {
    notFound();
  }

  const name =
    member.displayName?.trim() || copy.settings.displayNamePlaceholder;

  return (
    <div className="page-frame">
      <div className="grid gap-3">
        <BackLink href={routes.destinos} label={copy.destinos.title} />
        <div className="grid gap-1">
          <p className="section-label">{copy.nav.finances}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.destinos.memberTitle}
          </p>
        </div>
      </div>

      <MemberDestinosForm memberUserId={member.userId} methods={methods} />
    </div>
  );
}
