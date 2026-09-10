import { Suspense } from "react";

import { MaintenanceForm } from "@/components/maintenance-form";
import { MaintenanceFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { listVehicles } from "@/lib/vehicles";

export const metadata = { title: copy.maintenance.add };
export const dynamic = "force-dynamic";

export default async function AgregarTrabajoPage({
  searchParams,
}: {
  searchParams: Promise<{ vehiculo?: string }>;
}) {
  const params = await searchParams;

  return (
    <Suspense
      fallback={<MaintenanceFormPageSkeleton title={copy.maintenance.add} />}
    >
      <AddWorkForm vehicleId={params.vehiculo} />
    </Suspense>
  );
}

async function AddWorkForm({ vehicleId }: { vehicleId?: string }) {
  const vehicles = await listVehicles("active");
  const defaultVehicleId =
    vehicleId && vehicles.some((v) => v.id === vehicleId)
      ? vehicleId
      : undefined;

  return (
    <MaintenanceForm
      vehicles={vehicles}
      defaultVehicleId={defaultVehicleId}
      backHref={
        defaultVehicleId ? routes.vehicle(defaultVehicleId) : routes.vehicles
      }
    />
  );
}
