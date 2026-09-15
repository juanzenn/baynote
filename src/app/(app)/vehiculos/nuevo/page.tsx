import { VehicleForm } from "@/components/vehicle-form";
import { copy } from "@/lib/copy";
import { listCustomers } from "@/lib/customers";
import { routes } from "@/lib/routes";

export const metadata = { title: copy.vehicles.add };
export const dynamic = "force-dynamic";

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
