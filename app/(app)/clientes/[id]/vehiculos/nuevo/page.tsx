import { Suspense } from "react";
import { notFound } from "next/navigation";

import { VehicleForm } from "@/components/vehicle-form";
import { VehicleFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { getCustomer } from "@/lib/customers";
import { routes } from "@/lib/routes";

export const metadata = { title: copy.vehicles.add };
export const dynamic = "force-dynamic";

export default async function NuevoVehiculoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={<VehicleFormPageSkeleton title={copy.vehicles.add} />}
    >
      <NewVehicleForm customerId={id} />
    </Suspense>
  );
}

async function NewVehicleForm({ customerId }: { customerId: string }) {
  const customer = await getCustomer(customerId);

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
