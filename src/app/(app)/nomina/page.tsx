import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";
import { requireWorkshop } from "@/lib/workshop";

export const instant = false;

/** Legacy member path — Resumen absorbs Mi nómina. */
export default async function MyNominaRedirectPage() {
  const auth = await requireWorkshop();
  if ("error" in auth) {
    redirect(routes.signIn);
  }
  if (auth.role === "owner") {
    redirect(routes.cajaNomina);
  }
  redirect(routes.resumen);
}
