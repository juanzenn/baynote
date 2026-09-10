import { VehicleFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function EditarVehiculoLoading() {
  return <VehicleFormPageSkeleton title={copy.vehicles.edit} />;
}
