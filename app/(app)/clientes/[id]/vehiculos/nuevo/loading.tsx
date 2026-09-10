import { VehicleFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function NuevoVehiculoLoading() {
  return <VehicleFormPageSkeleton title={copy.vehicles.add} />;
}
