import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { CustomerArchiveActions } from "@/components/customer-archive-actions";
import { EmptyState } from "@/components/empty-state";
import { StatStrip } from "@/components/stat-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { copy } from "@/lib/copy";
import { getCustomer } from "@/lib/customers";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getCustomerCompletedSpendCents } from "@/lib/spend";
import { listCustomerVehicles, vehicleLabel } from "@/lib/vehicles";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await getCustomer(id);
  return {
    title: customer?.name ?? copy.customers.detail,
  };
}

export default async function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  const vehicles = await listCustomerVehicles(customer.id, "all");
  const spendCents = await getCustomerCompletedSpendCents(customer.id);
  const preferredLabel =
    copy.customers.preferredContactOptions[customer.preferredContact];

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <BackLink
            href={routes.customers}
            label={copy.customers.backToList}
          />
          <p className="section-label">{copy.customers.detail}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl tracking-[0.04em]">{customer.name}</h1>
            <Badge
              variant={customer.status === "active" ? "default" : "secondary"}
            >
              {customer.status === "active"
                ? copy.customers.statusActive
                : copy.customers.statusArchived}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <CustomerArchiveActions
            customerId={customer.id}
            status={customer.status}
          />
          <Button asChild>
            <Link href={routes.customerEdit(customer.id)}>{copy.common.edit}</Link>
          </Button>
        </div>
      </div>

      <StatStrip
        className="sm:grid-cols-2"
        items={[
          { label: copy.customers.vehicles, value: vehicles.length },
          {
            label: copy.cost.historicalSpend,
            value: `$${centsToDollarString(spendCents)}`,
          },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>{copy.customers.detail}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <DetailRow label={copy.customers.phone} value={customer.phone} />
          <DetailRow label={copy.customers.email} value={customer.email} />
          <DetailRow label={copy.customers.address} value={customer.address} />
          <DetailRow
            label={copy.customers.preferredContact}
            value={preferredLabel}
          />
          {customer.notes ? (
            <>
              <Separator />
              <div className="grid gap-1">
                <p className="text-muted-foreground">{copy.customers.notes}</p>
                <p className="whitespace-pre-wrap">{customer.notes}</p>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>{copy.customers.vehicles}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {copy.customers.vehicleCount(vehicles.length)}
            </p>
          </div>
          {customer.status === "active" ? (
            <Button asChild>
              <Link href={routes.customerVehicleNew(customer.id)}>
                {copy.customers.addVehicle}
              </Link>
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {vehicles.length === 0 ? (
            <EmptyState
              title={copy.customers.vehiclesEmpty}
              description={copy.empty.vehiclesHint}
            />
          ) : (
            <ul className="grid gap-3">
              {vehicles.map((vehicle) => (
                <li key={vehicle.id}>
                  <Link
                    href={routes.vehicle(vehicle.id)}
                    className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2.5 hover:bg-muted/40"
                  >
                    <span className="font-bold">{vehicleLabel(vehicle)}</span>
                    <span className="numeric text-sm text-muted-foreground">
                      {vehicle.currentKm.toLocaleString("es-VE")} km
                      {vehicle.status === "archived"
                        ? ` · ${copy.vehicles.statusArchived}`
                        : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  if (!value) {
    return null;
  }

  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <p className="text-muted-foreground">{label}</p>
      <p>{value}</p>
    </div>
  );
}
