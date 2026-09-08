import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { copy } from "@/lib/copy";

export default function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AppShell workshopName={copy.nav.untitledWorkshop}>{children}</AppShell>
  );
}
