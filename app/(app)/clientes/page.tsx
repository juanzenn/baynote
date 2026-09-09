import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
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
  const customers = await listCustomers(showArchived ? "archived" : "active");

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium">{copy.customers.title}</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-10">
            <Link
              href={
                showArchived
                  ? routes.customers
                  : `${routes.customers}?archivados=1`
              }
            >
              {showArchived
                ? copy.customers.showActive
                : copy.customers.showArchived}
            </Link>
          </Button>
          {!showArchived ? (
            <Button asChild className="h-10">
              <Link href={routes.customerNew}>{copy.customers.add}</Link>
            </Button>
          ) : null}
        </div>
      </div>

      {customers.length === 0 ? (
        <EmptyState
          title={
            showArchived ? copy.customers.emptyArchived : copy.customers.empty
          }
          description={showArchived ? undefined : copy.empty.customersHint}
          action={
            showArchived
              ? undefined
              : { href: routes.customerNew, label: copy.customers.add }
          }
        />
      ) : (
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
      )}
    </div>
  );
}
