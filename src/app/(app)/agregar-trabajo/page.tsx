import { MaintenanceForm } from "@/components/maintenance-form";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { listVehicles } from "@/lib/vehicles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.maintenance.add };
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
