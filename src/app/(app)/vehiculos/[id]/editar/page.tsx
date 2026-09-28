import { notFound } from "next/navigation";

import { VehicleForm } from "@/components/vehicle-form";
import { copy } from "@/lib/copy";
import { getSignedMediaUrl } from "@/lib/media";
import { routes } from "@/lib/routes";
import { getVehicle } from "@/lib/vehicles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.vehicles.edit };
export default async function EditarVehiculoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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
