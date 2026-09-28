import { notFound } from "next/navigation";

import { CustomerForm } from "@/components/customer-form";
import { copy } from "@/lib/copy";
import { getCustomer } from "@/lib/customers";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.customers.edit };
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
