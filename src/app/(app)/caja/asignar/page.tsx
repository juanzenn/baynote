import { redirect } from "next/navigation";

import { routes } from "@/lib/routes";

/** Por asignar moved under Proveedores → Pagar proveedores. */
export default function CajaAssignRedirectPage() {
  redirect(routes.providerPay);
}
