import { CustomerFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function NuevoClienteLoading() {
  return <CustomerFormPageSkeleton title={copy.customers.add} />;
}
