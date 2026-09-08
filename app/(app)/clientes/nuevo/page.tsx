import { CustomerForm } from "@/components/customer-form";
import { copy } from "@/lib/copy";

export const metadata = { title: copy.customers.add };
export const dynamic = "force-dynamic";

export default function NuevoClientePage() {
  return <CustomerForm />;
}
