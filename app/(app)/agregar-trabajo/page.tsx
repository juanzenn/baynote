import { MaintenanceForm } from "@/components/maintenance-form";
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
  const vehicles = await listVehicles("active");
  const defaultVehicleId =
    params.vehiculo && vehicles.some((v) => v.id === params.vehiculo)
      ? params.vehiculo
      : undefined;

  return (
    <MaintenanceForm
      vehicles={vehicles}
      defaultVehicleId={defaultVehicleId}
      backHref={
        defaultVehicleId
          ? routes.vehicle(defaultVehicleId)
          : routes.vehicles
      }
    />
  );
}
