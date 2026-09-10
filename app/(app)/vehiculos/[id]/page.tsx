import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { VehicleArchiveActions } from "@/components/vehicle-archive-actions";
import {
  LastServiceCard,
  VehicleTimeline,
} from "@/components/vehicle-timeline";
import {
  DetailCardSkeleton,
  DetailHeaderSkeleton,
  VehicleCoverSkeleton,
  VehicleHistorySkeleton,
} from "@/components/skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  pickUpcomingSource,
  resolveUpcomingService,
} from "@/lib/calculations/upcoming";
import { copy } from "@/lib/copy";
import { getSignedMediaUrl } from "@/lib/media";
import { centsToDollarString } from "@/lib/money";
import { routes } from "@/lib/routes";
import { getVehicleCompletedSpendCents } from "@/lib/spend";
import {
  latestCompletedService,
  listVehicleTimeline,
} from "@/lib/timeline";
import { formatDateDisplay } from "@/lib/validations/maintenance";
import { getVehicle, vehicleLabel } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const vehicle = await getVehicle(id);
  return {
    title: vehicle ? vehicleLabel(vehicle) : copy.vehicles.title,
  };
}

async function requireVehicle(id: string) {
  const vehicle = await getVehicle(id);
  if (!vehicle) {
    notFound();
  }
  return vehicle;
}

export default async function VehiculoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Suspense
        fallback={
          <>
            <DetailHeaderSkeleton actions={3} />
            <VehicleCoverSkeleton />
          </>
        }
      >
        <VehicleIdentity id={id} />
      </Suspense>
      <Suspense
        fallback={<DetailCardSkeleton title={copy.vehicles.title} rows={6} />}
      >
        <VehicleDetailsCard id={id} />
      </Suspense>
      <Suspense fallback={<VehicleHistorySkeleton />}>
        <VehicleHistory id={id} />
      </Suspense>
    </div>
  );
}

async function VehicleIdentity({ id }: { id: string }) {
  const vehicle = await requireVehicle(id);
  const identity = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
  const addWorkHref = `${routes.addWork}?vehiculo=${vehicle.id}`;
  const coverUrl = await getSignedMediaUrl(vehicle.coverImagePath);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-2">
          <Button asChild variant="ghost" className="h-9 w-fit px-0 text-muted-foreground">
            <Link href={routes.vehicles}>{copy.vehicles.backToList}</Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-medium">
              {vehicle.nickname ?? identity}
            </h1>
            <Badge variant="outline">
              {vehicle.status === "active"
                ? copy.vehicles.statusActive
                : copy.vehicles.statusArchived}
            </Badge>
          </div>
          {vehicle.nickname ? (
            <p className="text-muted-foreground">{identity}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <VehicleArchiveActions
            vehicleId={vehicle.id}
            status={vehicle.status}
          />
          <Button asChild variant="outline" className="h-10">
            <Link href={routes.vehicleEdit(vehicle.id)}>{copy.common.edit}</Link>
          </Button>
          <Button asChild className="h-10">
            <Link href={addWorkHref}>{copy.vehicles.addWork}</Link>
          </Button>
        </div>
      </div>
      {coverUrl ? (
        <Card className="overflow-hidden p-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
          <img
            src={coverUrl}
            alt={copy.vehicles.coverPhoto}
            className="max-h-72 w-full object-cover"
          />
        </Card>
      ) : null}
    </>
  );
}

async function VehicleDetailsCard({ id }: { id: string }) {
  const vehicle = await requireVehicle(id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.vehicles.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <DetailRow
          label={copy.vehicles.customer}
          value={
            <Link
              href={routes.customer(vehicle.customerId)}
              className="text-primary underline-offset-4 hover:underline"
            >
              {vehicle.customerName ?? copy.customers.title}
            </Link>
          }
        />
        <DetailRow
          label={copy.vehicles.currentKm}
          value={
            <span className="numeric">
              {vehicle.currentKm.toLocaleString("es-VE")} km
            </span>
          }
        />
        <DetailRow
          label={copy.vehicles.registration}
          value={
            vehicle.registration ? (
              <span className="numeric">{vehicle.registration}</span>
            ) : null
          }
        />
        <DetailRow
          label={copy.vehicles.vin}
          value={
            vehicle.vin ? <span className="numeric">{vehicle.vin}</span> : null
          }
        />
        <DetailRow label={copy.vehicles.color} value={vehicle.color} />
        <DetailRow
          label={copy.vehicles.fuelType}
          value={
            vehicle.fuelType
              ? copy.vehicles.fuelOptions[vehicle.fuelType]
              : null
          }
        />
        <DetailRow
          label={copy.vehicles.transmission}
          value={
            vehicle.transmission
              ? copy.vehicles.transmissionOptions[vehicle.transmission]
              : null
          }
        />
        {vehicle.notes ? (
          <div className="grid gap-1">
            <p className="text-muted-foreground">{copy.vehicles.notes}</p>
            <p className="whitespace-pre-wrap">{vehicle.notes}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

async function VehicleHistory({ id }: { id: string }) {
  const vehicle = await requireVehicle(id);
  const [totalCostCents, timeline] = await Promise.all([
    getVehicleCompletedSpendCents(vehicle.id),
    listVehicleTimeline(vehicle.id),
  ]);
  const lastService = latestCompletedService(timeline);
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = resolveUpcomingService({
    todayIso,
    currentKm: vehicle.currentKm,
    source: pickUpcomingSource(timeline),
  });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <LastServiceCard item={lastService} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {copy.vehicles.upcomingService}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {upcoming.hasData ? (
            <>
              {upcoming.isDue ? (
                <Badge variant="outline">{copy.vehicles.upcomingDue}</Badge>
              ) : (
                <Badge variant="outline">{copy.vehicles.upcomingKnown}</Badge>
              )}
              {upcoming.nextDate ? (
                <p className="text-sm">
                  {formatDateDisplay(upcoming.nextDate)}
                </p>
              ) : null}
              {upcoming.nextKm != null ? (
                <p className="numeric text-sm">
                  {upcoming.nextKm.toLocaleString("es-VE")} km
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {copy.vehicles.emptySection}
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{copy.vehicles.totalCost}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="numeric text-2xl font-medium">
            ${centsToDollarString(totalCostCents)}
          </p>
        </CardContent>
      </Card>
      <VehicleTimeline items={timeline} />
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  if (value == null || value === "") {
    return null;
  }

  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <p className="text-muted-foreground">{label}</p>
      <div>{value}</div>
    </div>
  );
}
