import { Suspense } from "react";
import { notFound } from "next/navigation";

import { VehicleForm } from "@/components/vehicle-form";
import { VehicleFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { getSignedMediaUrl } from "@/lib/media";
import { routes } from "@/lib/routes";
import { getVehicle } from "@/lib/vehicles";

export const metadata = { title: copy.vehicles.edit };
export const dynamic = "force-dynamic";

export default async function EditarVehiculoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={<VehicleFormPageSkeleton title={copy.vehicles.edit} />}
    >
      <EditVehicleForm id={id} />
    </Suspense>
  );
}

async function EditVehicleForm({ id }: { id: string }) {
  const vehicle = await getVehicle(id);

  if (!vehicle) {
    notFound();
  }

  const existingCoverUrl = await getSignedMediaUrl(vehicle.coverImagePath);

  return (
    <VehicleForm
      customerId={vehicle.customerId}
      vehicle={vehicle}
      backHref={routes.vehicle(vehicle.id)}
      existingCoverUrl={existingCoverUrl}
    />
  );
}
