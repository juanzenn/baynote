import { notFound } from "next/navigation";

import { CustomerForm } from "@/components/customer-form";
import { copy } from "@/lib/copy";
import { getCustomer } from "@/lib/customers";

export const metadata = { title: copy.customers.edit };
export const dynamic = "force-dynamic";

export default async function EditarClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  return <CustomerForm customer={customer} />;
}
