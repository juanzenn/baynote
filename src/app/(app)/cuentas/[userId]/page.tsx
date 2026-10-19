import { notFound, redirect } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { MemberCuentasForm } from "@/components/member-cuentas-form";
import { copy } from "@/lib/copy";
import {
  getCuentasMember,
  listMemberPaymentMethods,
} from "@/lib/member-payment-methods";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.cuentas.memberTitle };

export default async function CuentaMemberPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const { userId } = await params;
  const member = await getCuentasMember(userId);

  if (!member) {
    notFound();
  }

  // Owner shares Ajustes → Pagos; no separate member accounts.
  if (member.usesWorkshopPagos) {
    redirect(
      auth.role === "owner" ? routes.settingsSection("pagos") : routes.cuentas,
    );
  }

  const methods = await listMemberPaymentMethods(userId);
  const name =
    member.displayName?.trim() || copy.settings.displayNamePlaceholder;

  return (
    <div className="page-frame">
      <div className="grid gap-3">
        <BackLink href={routes.cuentas} label={copy.cuentas.title} />
        <div className="grid gap-1">
          <p className="section-label">{copy.nav.finances}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.cuentas.memberTitle}
          </p>
        </div>
      </div>

      <MemberCuentasForm memberUserId={member.userId} methods={methods} />
    </div>
  );
}
