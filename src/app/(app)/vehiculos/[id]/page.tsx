import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { BackLink } from "@/components/back-link";
import { StatStrip } from "@/components/stat-strip";
import { VehicleArchiveActions } from "@/components/vehicle-archive-actions";
import { VehicleConditionGallery } from "@/components/vehicle-condition-gallery";
import { VehicleConditionUploader } from "@/components/vehicle-condition-uploader";
import {
  LastServiceCard,
  VehicleTimeline,
} from "@/components/vehicle-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { listVehicleConditionPhotos } from "@/lib/vehicle-photos";
import { getVehicle, vehicleLabel } from "@/lib/vehicles";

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
  const vehicle = await getVehicle(id);
  return {
    title: vehicle ? vehicleLabel(vehicle) : copy.vehicles.title,
  };
}

export default async function VehiculoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const vehicle = await getVehicle(id);

  if (!vehicle) {
    notFound();
  }

  const identity = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
  const addWorkHref = `${routes.addWork}?vehiculo=${vehicle.id}`;
  const [coverUrl, totalCostCents, timeline, conditionPhotos] =
    await Promise.all([
      getSignedMediaUrl(vehicle.coverImagePath),
      getVehicleCompletedSpendCents(vehicle.id),
      listVehicleTimeline(vehicle.id),
      listVehicleConditionPhotos(vehicle.id),
    ]);
  const lastService = latestCompletedService(timeline);
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = resolveUpcomingService({
    todayIso,
    currentKm: vehicle.currentKm,
    source: pickUpcomingSource(timeline),
  });
  const canEditPhotos = vehicle.status === "active";

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <BackLink
            href={routes.vehicles}
            label={copy.vehicles.backToList}
          />
          {vehicle.registration ? (
            <span className="plate w-fit text-xl">{vehicle.registration}</span>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl tracking-[0.04em]">
              {vehicle.nickname ?? identity}
            </h1>
            <Badge
              variant={vehicle.status === "active" ? "default" : "secondary"}
            >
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
          <Button asChild variant="outline">
            <Link href={routes.vehicleEdit(vehicle.id)}>{copy.common.edit}</Link>
          </Button>
          <Button asChild>
            <Link href={addWorkHref}>{copy.vehicles.addWork}</Link>
          </Button>
        </div>
      </div>

      <StatStrip
        className="sm:grid-cols-3"
        items={[
          {
            label: copy.vehicles.currentKm,
            value: vehicle.currentKm.toLocaleString("es-VE"),
            hint: "km",
          },
          {
            label: copy.vehicles.totalCost,
            value: `$${centsToDollarString(totalCostCents)}`,
          },
          { label: copy.vehicles.timeline, value: timeline.length },
        ]}
      />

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

      <Card>
        <CardHeader>
          <CardTitle>{copy.vehicles.conditionPhotos.section}</CardTitle>
          <CardDescription>
            {copy.vehicles.conditionPhotos.hint}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <p className="text-sm text-muted-foreground">
            {copy.vehicles.conditionPhotos.count(conditionPhotos.length)}
          </p>
          <VehicleConditionGallery
            photos={conditionPhotos}
            editable={canEditPhotos}
          />
          {canEditPhotos ? (
            <VehicleConditionUploader
              vehicleId={vehicle.id}
              currentCount={conditionPhotos.length}
            />
          ) : null}
        </CardContent>
      </Card>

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
                  <Badge variant="destructive">
                    {copy.vehicles.upcomingDue}
                  </Badge>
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
        <VehicleTimeline items={timeline} />
      </div>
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
