"use client";

import { AppShell } from "@/components/app-shell";
import { buildShellNav } from "@/lib/shell-nav";

/**
 * Local visual harness for shell nav (no auth / workshop).
 * Not linked from product UI — remove after design sign-off if desired.
 */
export default function NavPreviewPage() {
  return (
    <AppShell workshopName="Taller Demo" navEntries={buildShellNav("owner")}>
      <div className="space-y-3">
        <h1 className="font-display text-2xl uppercase tracking-[0.06em]">
          Vista previa · navegación
        </h1>
        <p className="text-sm text-muted-foreground">
          En móvil, toca <strong>Finanzas</strong> para abrir el drawer de la
          sección. Escritorio sigue mostrando los enlaces planos en la barra
          superior.
        </p>
      </div>
    </AppShell>
  );
}
