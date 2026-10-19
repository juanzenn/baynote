import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";
import { isManagerRole, requireWorkshop } from "@/lib/workshop";

export const instant = false;

/** Legacy member path — Resumen absorbs Mi nómina. */
export default async function MyNominaRedirectPage() {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    redirect(routes.signIn);
  }
  if (isManagerRole(auth.role)) {
    redirect(routes.cajaNomina);
  }
  redirect(routes.resumen);
}
