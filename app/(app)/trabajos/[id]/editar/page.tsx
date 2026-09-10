import { Suspense } from "react";
import { notFound } from "next/navigation";

import { MaintenanceForm } from "@/components/maintenance-form";
import { MaintenanceFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";
import { getMaintenanceRecord } from "@/lib/maintenance";
import { routes } from "@/lib/routes";
import { listVehicles, getVehicle } from "@/lib/vehicles";

export const metadata = { title: copy.maintenance.edit };
export const dynamic = "force-dynamic";

export default async function EditarTrabajoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={<MaintenanceFormPageSkeleton title={copy.maintenance.edit} />}
    >
      <EditWorkForm id={id} />
    </Suspense>
  );
}

async function EditWorkForm({ id }: { id: string }) {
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
      backHref={routes.work(record.id)}
    />
  );
}
