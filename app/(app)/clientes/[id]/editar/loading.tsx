import { CustomerFormPageSkeleton } from "@/components/skeletons";
import { copy } from "@/lib/copy";

export default function EditarClienteLoading() {
  return <CustomerFormPageSkeleton title={copy.customers.edit} />;
}
