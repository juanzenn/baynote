import { VehicleForm } from "@/components/vehicle-form";
import { copy } from "@/lib/copy";
import { listCustomers } from "@/lib/customers";
import { routes } from "@/lib/routes";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.vehicles.add };
export default async function NuevoVehiculoPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string }>;
}) {
  const params = await searchParams;
  const customers = await listCustomers("active");
  const defaultCustomerId =
    params.cliente && customers.some((c) => c.id === params.cliente)
      ? params.cliente
      : undefined;

  return (
    <VehicleForm
      customers={customers.map((c) => ({ id: c.id, name: c.name }))}
      customerId={defaultCustomerId}
      backHref={routes.vehicles}
    />
  );
}
