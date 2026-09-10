import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CustomerArchiveActions } from "@/components/customer-archive-actions";
import { EmptyState } from "@/components/empty-state";
import {
  CustomerVehiclesCardSkeleton,
  DetailCardSkeleton,
  DetailHeaderSkeleton,
} from "@/components/skeletons";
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

export const dynamic = "force-dynamic";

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

async function requireCustomer(id: string) {
  const customer = await getCustomer(id);
  if (!customer) {
    notFound();
  }
  return customer;
}

export default async function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Suspense fallback={<DetailHeaderSkeleton subtitle={false} />}>
        <CustomerHeader id={id} />
      </Suspense>
      <Suspense
        fallback={<DetailCardSkeleton title={copy.customers.detail} rows={5} />}
      >
        <CustomerDetailsCard id={id} />
      </Suspense>
      <Suspense fallback={<CustomerVehiclesCardSkeleton />}>
        <CustomerVehiclesCard id={id} />
      </Suspense>
    </div>
  );
}

async function CustomerHeader({ id }: { id: string }) {
  const customer = await requireCustomer(id);

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-2">
        <Button asChild variant="ghost" className="h-9 w-fit px-0 text-muted-foreground">
          <Link href={routes.customers}>{copy.customers.backToList}</Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-medium">{customer.name}</h1>
          <Badge variant="outline">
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
        <Button asChild className="h-10">
          <Link href={routes.customerEdit(customer.id)}>{copy.common.edit}</Link>
        </Button>
      </div>
    </div>
  );
}

async function CustomerDetailsCard({ id }: { id: string }) {
  const customer = await requireCustomer(id);
  const spendCents = await getCustomerCompletedSpendCents(customer.id);
  const preferredLabel =
    copy.customers.preferredContactOptions[customer.preferredContact];

  return (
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
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <p className="text-muted-foreground">{copy.cost.historicalSpend}</p>
          <p className="numeric">${centsToDollarString(spendCents)}</p>
        </div>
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
  );
}

async function CustomerVehiclesCard({ id }: { id: string }) {
  const customer = await requireCustomer(id);
  const vehicles = await listCustomerVehicles(customer.id, "all");

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle>{copy.customers.vehicles}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {copy.customers.vehicleCount(vehicles.length)}
          </p>
        </div>
        {customer.status === "active" ? (
          <Button asChild className="h-10">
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
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-3 hover:bg-muted/40"
                >
                  <span className="font-medium">{vehicleLabel(vehicle)}</span>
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
