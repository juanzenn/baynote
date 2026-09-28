import { notFound } from "next/navigation";

import { MaintenanceForm } from "@/components/maintenance-form";
import { copy } from "@/lib/copy";
import { getMaintenanceRecord } from "@/lib/maintenance";
import { routes, workFromListParam } from "@/lib/routes";
import { listVehicles, getVehicle } from "@/lib/vehicles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.maintenance.edit };
export default async function EditarTrabajoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;
  const fromList = from === workFromListParam;
  const record = await getMaintenanceRecord(id);

  if (!record) {
    notFound();
  }

  const vehicles = await listVehicles("active");
  const current = await getVehicle(record.vehicleId);
  const options =
    current && !vehicles.some((v) => v.id === current.id)
      ? [current, ...vehicles]
      : vehicles;

  return (
    <MaintenanceForm
      vehicles={options}
      record={record}
      backHref={routes.work(record.id, fromList ? { from: "list" } : undefined)}
    />
  );
}
