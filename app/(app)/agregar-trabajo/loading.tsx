import { MaintenanceFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function AgregarTrabajoLoading() {
  return <MaintenanceFormPageSkeleton title={copy.maintenance.add} />;
}
