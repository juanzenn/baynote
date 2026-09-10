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
import { routes } from "@/lib/routes";
import { listVehicles, vehicleLabel } from "@/lib/vehicles";

export const metadata = { title: copy.vehicles.title };
export const dynamic = "force-dynamic";

export default async function VehiculosPage({
  searchParams,
}: {
  searchParams: Promise<{ archivados?: string }>;
}) {
  const params = await searchParams;
  const showArchived = params.archivados === "1";
  const vehicles = await listVehicles(showArchived ? "archived" : "active");

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium">{copy.vehicles.title}</h1>
        <Button asChild variant="outline" className="h-10">
          <Link
            href={
              showArchived ? routes.vehicles : `${routes.vehicles}?archivados=1`
            }
          >
            {showArchived
              ? copy.vehicles.showActive
              : copy.vehicles.showArchived}
          </Link>
        </Button>
      </div>

      {vehicles.length === 0 ? (
        <EmptyState
          title={
            showArchived ? copy.vehicles.emptyArchived : copy.vehicles.empty
          }
          description={showArchived ? undefined : copy.empty.vehiclesHint}
          action={
            showArchived
              ? undefined
              : { href: routes.customers, label: copy.empty.vehiclesCta }
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.vehicles.title}</TableHead>
                <TableHead>{copy.vehicles.customer}</TableHead>
                <TableHead>{copy.vehicles.registration}</TableHead>
                <TableHead>{copy.vehicles.currentKm}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.map((vehicle) => (
                <TableRow key={vehicle.id}>
                  <TableCell>
                    <Link
                      href={routes.vehicle(vehicle.id)}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {vehicleLabel(vehicle)}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={routes.customer(vehicle.customerId)}
                      className="text-muted-foreground underline-offset-4 hover:underline"
                    >
                      {vehicle.customerName ?? "—"}
                    </Link>
                  </TableCell>
                  <TableCell className="numeric text-muted-foreground">
                    {vehicle.registration ?? "—"}
                  </TableCell>
                  <TableCell className="numeric text-muted-foreground">
                    {vehicle.currentKm.toLocaleString("es-VE")} km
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
