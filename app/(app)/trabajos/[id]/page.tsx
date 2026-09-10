import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { DiscardDraftButton } from "@/components/discard-draft-button";
import { RecordCostSummaryCard } from "@/components/record-cost-summary";
import { RecordLaborSection } from "@/components/record-labor-section";
import { RecordPartsSection } from "@/components/record-parts-section";
import { RecordPhotoGallery } from "@/components/record-photo-gallery";
import { RecordPhotoUploader } from "@/components/record-photo-uploader";
import { RecordStatusActions } from "@/components/record-status-actions";
import {
  CostSummaryCardSkeleton,
  DetailCardSkeleton,
  DetailHeaderSkeleton,
  LineItemsCardSkeleton,
  PhotosCardSkeleton,
} from "@/components/skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { recordCostSummary } from "@/lib/calculations/summary";
import { copy } from "@/lib/copy";
import { listRecordLabor } from "@/lib/labor";
import { getMaintenanceRecord } from "@/lib/maintenance";
import { listRecordParts } from "@/lib/parts";
import { listRecordPhotos } from "@/lib/photos";
import { getWorkshopProfile } from "@/lib/profile";
import { routes } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getMaintenanceRecord(id);
  return {
    title: record?.title ?? copy.maintenance.detail,
  };
}

async function requireRecord(id: string) {
  const record = await getMaintenanceRecord(id);
  if (!record) {
    notFound();
  }
  return record;
}

export default async function TrabajoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Suspense fallback={<DetailHeaderSkeleton actions={3} />}>
        <WorkHeader id={id} />
      </Suspense>
      <Suspense
        fallback={
          <DetailCardSkeleton title={copy.maintenance.detail} rows={5} />
        }
      >
        <WorkDetailsCard id={id} />
      </Suspense>
      <Suspense fallback={<LineItemsCardSkeleton title={copy.parts.section} />}>
        <WorkParts id={id} />
      </Suspense>
      <Suspense fallback={<LineItemsCardSkeleton title={copy.labor.section} />}>
        <WorkLabor id={id} />
      </Suspense>
      <Suspense fallback={<CostSummaryCardSkeleton />}>
        <WorkCost id={id} />
      </Suspense>
      <Suspense fallback={<PhotosCardSkeleton />}>
        <WorkPhotos id={id} />
      </Suspense>
    </div>
  );
}

async function WorkHeader({ id }: { id: string }) {
  const record = await requireRecord(id);

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-2">
        <Button asChild variant="ghost" className="h-9 w-fit px-0 text-muted-foreground">
          <Link href={routes.vehicle(record.vehicleId)}>
            {copy.maintenance.backToVehicle}
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-medium">{record.title}</h1>
          <Badge variant="outline">
            {copy.maintenance.statusOptions[record.status]}
          </Badge>
        </div>
        {record.vehicleLabel ? (
          <p className="text-muted-foreground">{record.vehicleLabel}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {record.status === "draft" ? (
          <DiscardDraftButton recordId={record.id} />
        ) : null}
        <RecordStatusActions recordId={record.id} status={record.status} />
        <Button asChild variant="outline" className="h-10">
          <Link href={routes.workEdit(record.id)}>{copy.common.edit}</Link>
        </Button>
      </div>
    </div>
  );
}

async function WorkDetailsCard({ id }: { id: string }) {
  const record = await requireRecord(id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.maintenance.detail}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <DetailRow
          label={copy.maintenance.date}
          value={formatDateDisplay(record.date)}
        />
        <DetailRow
          label={copy.maintenance.km}
          value={
            <span className="numeric">
              {record.km.toLocaleString("es-VE")} km
            </span>
          }
        />
        <div className="grid gap-1">
          <p className="text-muted-foreground">
            {copy.maintenance.description}
          </p>
          <p className="whitespace-pre-wrap">{record.description}</p>
        </div>
        {record.internalNotes ? (
          <div className="grid gap-1">
            <p className="text-muted-foreground">
              {copy.maintenance.internalNotes}
            </p>
            <p className="whitespace-pre-wrap">{record.internalNotes}</p>
          </div>
        ) : null}
        {record.ownerNotes ? (
          <div className="grid gap-1">
            <p className="text-muted-foreground">
              {copy.maintenance.ownerNotes}
            </p>
            <p className="whitespace-pre-wrap">{record.ownerNotes}</p>
          </div>
        ) : null}
        <DetailRow
          label={copy.maintenance.nextServiceDate}
          value={
            record.nextServiceDate
              ? formatDateDisplay(record.nextServiceDate)
              : null
          }
        />
        <DetailRow
          label={copy.maintenance.nextServiceKm}
          value={
            record.nextServiceKm != null ? (
              <span className="numeric">
                {record.nextServiceKm.toLocaleString("es-VE")} km
              </span>
            ) : null
          }
        />
      </CardContent>
    </Card>
  );
}

async function WorkParts({ id }: { id: string }) {
  const record = await requireRecord(id);
  const [parts, profile] = await Promise.all([
    listRecordParts(record.id),
    getWorkshopProfile(),
  ]);
  const markupBps = profile?.partsMarkupBps ?? 0;

  return (
    <RecordPartsSection
      recordId={record.id}
      parts={parts}
      markupBps={markupBps}
    />
  );
}

async function WorkLabor({ id }: { id: string }) {
  const record = await requireRecord(id);
  const [labor, profile] = await Promise.all([
    listRecordLabor(record.id),
    getWorkshopProfile(),
  ]);
  const defaultLaborRateCents = profile?.defaultLaborRateCents ?? 0;

  return (
    <RecordLaborSection
      recordId={record.id}
      entries={labor}
      defaultRateCents={defaultLaborRateCents}
    />
  );
}

async function WorkCost({ id }: { id: string }) {
  const record = await requireRecord(id);
  const [parts, labor, profile] = await Promise.all([
    listRecordParts(record.id),
    listRecordLabor(record.id),
    getWorkshopProfile(),
  ]);
  const markupBps = profile?.partsMarkupBps ?? 0;
  const costSummary = recordCostSummary(
    parts.map((p) => ({
      quantity: p.quantity,
      unitCostCents: p.unitCostCents,
    })),
    labor.map((l) => ({
      durationMinutes: l.durationMinutes,
      hourlyRateCents: l.hourlyRateCents,
    })),
    markupBps,
  );

  return <RecordCostSummaryCard summary={costSummary} />;
}

async function WorkPhotos({ id }: { id: string }) {
  const record = await requireRecord(id);
  const photos = await listRecordPhotos(record.id);
  const canAddPhotos =
    record.status === "draft" || record.status === "in_progress";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{copy.photos.section}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {copy.photos.count(photos.length)}
        </p>
      </CardHeader>
      <CardContent className="grid gap-6">
        <RecordPhotoGallery photos={photos} editable={canAddPhotos} />
        {canAddPhotos ? (
          <RecordPhotoUploader
            recordId={record.id}
            currentCount={photos.length}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {copy.photos.lockedHint}
          </p>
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
