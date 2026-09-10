import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import {
  CustomersListHeader,
  CustomersTableSkeleton,
} from "@/components/skeletons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import { listCustomers } from "@/lib/customers";
import { routes } from "@/lib/routes";

export const metadata = { title: copy.customers.title };
export const dynamic = "force-dynamic";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ archivados?: string }>;
}) {
  const params = await searchParams;
  const showArchived = params.archivados === "1";

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <CustomersListHeader showArchived={showArchived} />
      <Suspense fallback={<CustomersTableSkeleton />}>
        <CustomersTable showArchived={showArchived} />
      </Suspense>
    </div>
  );
}

async function CustomersTable({ showArchived }: { showArchived: boolean }) {
  const customers = await listCustomers(showArchived ? "archived" : "active");

  if (customers.length === 0) {
    return (
      <EmptyState
        title={
          showArchived ? copy.customers.emptyArchived : copy.customers.empty
        }
        description={showArchived ? undefined : copy.empty.customersHint}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{copy.customers.name}</TableHead>
            <TableHead>{copy.customers.phone}</TableHead>
            <TableHead>{copy.customers.email}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {customers.map((customer) => (
            <TableRow key={customer.id}>
              <TableCell>
                <Link
                  href={routes.customer(customer.id)}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {customer.name}
                </Link>
              </TableCell>
              <TableCell className="numeric text-muted-foreground">
                {customer.phone ?? "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {customer.email ?? "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
