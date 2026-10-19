import { notFound, redirect } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { ProviderForm } from "@/components/provider-form";
import { copy } from "@/lib/copy";
import { getProvider } from "@/lib/providers";
import { routes } from "@/lib/routes";
import { requireWorkshopManager } from "@/lib/workshop";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.providers.edit };

export default async function EditarProveedorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireWorkshopManager();
  if ("error" in auth) {
    redirect(routes.home);
  }

  const { id } = await params;
  const provider = await getProvider(id);
  if (!provider) {
    notFound();
  }

  return (
    <div className="page-frame">
      <div className="grid gap-3">
        <BackLink href={routes.providers} label={copy.providers.title} />
        <div className="grid gap-1">
          <p className="section-label">{copy.nav.finances}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.providers.edit}
          </h1>
          <p className="text-sm text-muted-foreground">{provider.name}</p>
        </div>
      </div>

      <ProviderForm
        provider={{
          id: provider.id,
          name: provider.name,
          kind: provider.kind,
          notes: provider.notes,
          status: provider.status,
        }}
        methods={provider.methods}
      />
    </div>
  );
}
