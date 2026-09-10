import { MaintenanceFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function EditarTrabajoLoading() {
  return <MaintenanceFormPageSkeleton title={copy.maintenance.edit} />;
}
