import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { FilterChip, ListFooter, ListToolbar } from "@/components/list-chrome";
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

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.customers.title };
export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ archivados?: string }>;
}) {
  const params = await searchParams;
  const showArchived = params.archivados === "1";
  const customers = await listCustomers(showArchived ? "archived" : "active");

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.appName}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.customers.title}
          </h1>
        </div>
        {!showArchived ? (
          <Button asChild>
            <Link href={routes.customerNew}>{copy.customers.add}</Link>
          </Button>
        ) : null}
      </div>

      <div className="grid gap-0">
        <ListToolbar>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              href={routes.customers}
              label={copy.customers.showActive}
              count={showArchived ? undefined : customers.length}
              active={!showArchived}
            />
            <FilterChip
              href={`${routes.customers}?archivados=1`}
              label={copy.customers.showArchived}
              count={showArchived ? customers.length : undefined}
              active={showArchived}
            />
          </div>
        </ListToolbar>

        {customers.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              title={
                showArchived
                  ? copy.customers.emptyArchived
                  : copy.customers.empty
              }
              description={showArchived ? undefined : copy.empty.customersHint}
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.customers.name}</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {copy.customers.phone}
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    {copy.customers.email}
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    {copy.customers.preferredContact}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => {
                  // Narrow screens drop the dedicated columns, so the same
                  // details ride along under the name instead.
                  const details = [customer.phone, customer.email]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <TableRow key={customer.id}>
                      <TableCell>
                        <div className="grid gap-0.5">
                          <Link
                            href={routes.customer(customer.id)}
                            className="font-bold underline-offset-4 hover:underline"
                          >
                            {customer.name}
                          </Link>
                          {details ? (
                            // wrap-anywhere, not break-words: only "anywhere"
                            // shrinks the column's min-content width, so a long
                            // email can't stretch the table into a scrollbar.
                            <span className="numeric wrap-anywhere text-xs text-muted-foreground sm:hidden">
                              {details}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="numeric hidden text-muted-foreground sm:table-cell">
                        {customer.phone ?? "—"}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {customer.email ?? "—"}
                      </TableCell>
                      <TableCell className="section-label hidden lg:table-cell">
                        {
                          copy.customers.preferredContactOptions[
                            customer.preferredContact
                          ]
                        }
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ListFooter>
              {customers.length} {copy.customers.title}
            </ListFooter>
          </>
        )}
      </div>
    </div>
  );
}
