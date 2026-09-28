import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { FilterChip, ListFooter, ListToolbar } from "@/components/list-chrome";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { listVehicles, vehicleLabel } from "@/lib/vehicles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.vehicles.title };
export default async function VehiculosPage({
  searchParams,
}: {
  searchParams: Promise<{ archivados?: string }>;
}) {
  const params = await searchParams;
  const showArchived = params.archivados === "1";
  const vehicles = await listVehicles(showArchived ? "archived" : "active");

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.appName}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.vehicles.title}
          </h1>
        </div>
      </div>

      <div className="grid gap-0">
        <ListToolbar>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              href={routes.vehicles}
              label={copy.vehicles.showActive}
              count={showArchived ? undefined : vehicles.length}
              active={!showArchived}
            />
            <FilterChip
              href={`${routes.vehicles}?archivados=1`}
              label={copy.vehicles.showArchived}
              count={showArchived ? vehicles.length : undefined}
              active={showArchived}
            />
          </div>
        </ListToolbar>

        {vehicles.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              title={
                showArchived ? copy.vehicles.emptyArchived : copy.vehicles.empty
              }
              description={showArchived ? undefined : copy.empty.vehiclesHint}
              action={
                showArchived
                  ? undefined
                  : { href: routes.vehicleNew, label: copy.empty.vehiclesCta }
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.vehicles.registration}</TableHead>
                  <TableHead>{copy.vehicles.title}</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {copy.vehicles.customer}
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {copy.vehicles.currentKm}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.map((vehicle) => {
                  const km = `${vehicle.currentKm.toLocaleString("es-VE")} km`;
                  // Narrow screens drop the owner and mileage columns, so the
                  // same details ride along under the vehicle name instead.
                  const details = [vehicle.customerName, km]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <TableRow key={vehicle.id}>
                      <TableCell className="align-top">
                        {vehicle.registration ? (
                          <span className="plate text-xs">
                            {vehicle.registration}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="grid gap-0.5">
                          <Link
                            href={routes.vehicle(vehicle.id)}
                            className="font-bold underline-offset-4 hover:underline"
                          >
                            {vehicleLabel(vehicle)}
                          </Link>
                          <span className="numeric wrap-anywhere text-xs text-muted-foreground sm:hidden">
                            {details}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Link
                          href={routes.customer(vehicle.customerId)}
                          className="text-muted-foreground underline-offset-4 hover:underline"
                        >
                          {vehicle.customerName ?? "—"}
                        </Link>
                      </TableCell>
                      <TableCell className="numeric hidden text-muted-foreground sm:table-cell">
                        {km}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ListFooter>
              {vehicles.length} {copy.vehicles.title}
            </ListFooter>
          </>
        )}
      </div>
    </div>
  );
}
