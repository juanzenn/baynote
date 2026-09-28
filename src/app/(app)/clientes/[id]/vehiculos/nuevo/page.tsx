import { notFound } from "next/navigation";

import { VehicleForm } from "@/components/vehicle-form";
import { copy } from "@/lib/copy";
import { getCustomer } from "@/lib/customers";
import { routes } from "@/lib/routes";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.vehicles.add };
export default async function NuevoVehiculoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer || customer.status === "archived") {
    notFound();
  }

  return (
    <VehicleForm
      customerId={customer.id}
      backHref={routes.customer(customer.id)}
    />
  );
}
