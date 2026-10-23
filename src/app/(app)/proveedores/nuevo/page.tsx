import { redirect } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { ProviderForm } from "@/components/provider-form";
import { copy } from "@/lib/copy";
import { emptyProviderMethods } from "@/lib/providers";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.providers.add };

export default async function NuevoProveedorPage() {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  return (
    <div className="page-frame">
      <div className="grid gap-3">
        <BackLink href={routes.providers} label={copy.providers.title} />
        <div className="grid gap-1">
          <p className="section-label">{copy.nav.finances}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.providers.add}
          </h1>
        </div>
      </div>

      <ProviderForm methods={emptyProviderMethods()} />
    </div>
  );
}
