import { Suspense } from "react";
import { notFound } from "next/navigation";

import { CustomerForm } from "@/components/customer-form";
import { CustomerFormPageSkeleton } from "@/components/skeletons";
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

  return (
    <Suspense
      fallback={<CustomerFormPageSkeleton title={copy.customers.edit} />}
    >
      <EditCustomerForm id={id} />
    </Suspense>
  );
}

async function EditCustomerForm({ id }: { id: string }) {
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  return <CustomerForm customer={customer} />;
}
