import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { BackLink } from "@/components/back-link";
import { DiscardDraftButton } from "@/components/discard-draft-button";
import { MemberRecordCostSummaryCard } from "@/components/member-record-cost-summary";
import { MemberRecordLaborSection } from "@/components/member-record-labor-section";
import { RecordCostSummaryCard } from "@/components/record-cost-summary";
import { RecordLaborSection } from "@/components/record-labor-section";
import { RecordPartsSection } from "@/components/record-parts-section";
import { RecordPhotoGallery } from "@/components/record-photo-gallery";
import { RecordPhotoUploader } from "@/components/record-photo-uploader";
import { RecordStatusActions } from "@/components/record-status-actions";
import { ShareJobLinkButton } from "@/components/share-job-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listAssignmentMembers } from "@/lib/actions/labor-assignments";
import {
  laborExcessCents,
  memberLaborCommissionCents,
  memberLaborShareCentsByEntry,
} from "@/lib/calculations/labor-share";
import { recordCostSummary } from "@/lib/calculations/summary";
import { copy } from "@/lib/copy";
import { listRecordLabor } from "@/lib/labor";
import { listRecordLaborAssignments } from "@/lib/labor-assignments";
import { filterLaborAssignedToMember } from "@/lib/labor-member-visibility";
import { listLaborRoles } from "@/lib/labor-roles";
import { listRecordJobLineLocks } from "@/lib/job-line-locks";
import { getMaintenanceRecord } from "@/lib/maintenance";
import { listRecordParts } from "@/lib/parts";
import { listRecordPhotos } from "@/lib/photos";
import { getWorkshopProfile } from "@/lib/profile";
import { isManagerRole, isOwnerRole } from "@/lib/workshop-roles";
import { routes, workFromListParam } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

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
  const record = await getMaintenanceRecord(id);
  return {
    title: record?.title ?? copy.maintenance.detail,
  };
}

export default async function TrabajoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;
  const fromList = from === workFromListParam;
  const record = await getMaintenanceRecord(id);

  if (!record) {
    notFound();
  }

  const [photos, parts, labor, profile, assignments, roles, membersResult, lineLocks] =
    await Promise.all([
      listRecordPhotos(record.id),
      listRecordParts(record.id),
      listRecordLabor(record.id),
      getWorkshopProfile(),
      listRecordLaborAssignments(record.id),
      listLaborRoles(),
      listAssignmentMembers(),
      listRecordJobLineLocks(record.id),
    ]);
  const canAddPhotos =
    record.status === "draft" || record.status === "in_progress";
  const markupBps = profile?.partsMarkupBps ?? 0;
  const defaultLaborRateCents = profile?.defaultLaborRateCents ?? 0;
  const assignmentMembers =
    membersResult && "members" in membersResult ? membersResult.members : [];
  const costSummary = recordCostSummary(
    parts.map((p) => ({
      quantity: p.quantity,
      unitCostCents: p.unitCostCents,
      markupBps: p.markupBps,
      deliveryCostCents: p.deliveryCostCents,
    })),
    labor.map((l) => ({
      durationMinutes: l.durationMinutes,
      hourlyRateCents: l.hourlyRateCents,
    })),
  );
  const role = profile?.role ?? "owner";
  const isManager = isManagerRole(role);
  const shareLabor = labor.map((l) => ({
    id: l.id,
    durationMinutes: l.durationMinutes,
    hourlyRateCents: l.hourlyRateCents,
  }));
  const shareAssignments = assignments.map((a) => ({
    laborEntryId: a.laborEntryId,
    memberUserId: a.memberUserId,
    shareBps: a.shareBps,
  }));
  const ownerLaborTakeaway = profile
    ? {
        label: copy.cost.laborExcess,
        amountCents: laborExcessCents(shareLabor, shareAssignments),
      }
    : undefined;
  const memberCommissionCents = profile
    ? memberLaborCommissionCents(
        shareLabor,
        shareAssignments,
        profile.id,
      )
    : 0;
  const memberShareByEntry = profile
    ? memberLaborShareCentsByEntry(
        shareLabor,
        shareAssignments,
        profile.id,
      )
    : new Map<string, number>();
  const memberLabor = profile
    ? filterLaborAssignedToMember(labor, assignments, profile.id).map(
        (entry) => ({
          ...entry,
          commissionCents: memberShareByEntry.get(entry.id) ?? 0,
        }),
      )
    : [];
  const backHref = fromList
    ? routes.works
    : routes.vehicle(record.vehicleId);
  const backLabel = fromList
    ? copy.maintenance.backToList
    : copy.maintenance.backToVehicle;
  const editOpts = fromList ? ({ from: "list" } as const) : undefined;

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <BackLink href={backHref} label={backLabel} />
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl tracking-[0.04em]">{record.title}</h1>
            <Badge
              variant={record.status === "completed" ? "default" : "secondary"}
            >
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
          <RecordStatusActions
            recordId={record.id}
            status={record.status}
          />
          <ShareJobLinkButton shareToken={record.shareToken} />
          <Button asChild variant="outline">
            <Link href={routes.workQuote(record.id, { print: true })}>
              {copy.quotePdf.print}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={routes.workEdit(record.id, editOpts)}>
              {copy.common.edit}
            </Link>
          </Button>
        </div>
      </div>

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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <RecordPartsSection
          recordId={record.id}
          parts={parts}
          defaultMarkupBps={markupBps}
          lineLocks={lineLocks.parts}
          showPartsEconomics={isManager}
        />

        {isManager ? (
          <RecordLaborSection
            recordId={record.id}
            entries={labor}
            defaultRateCents={defaultLaborRateCents}
            assignments={assignments}
            roles={roles}
            members={assignmentMembers}
            canManageAssignments
            canCreateRoles={isOwnerRole(role)}
            lineLocks={lineLocks.labor}
          />
        ) : (
          <MemberRecordLaborSection entries={memberLabor} />
        )}
      </div>

      {isManager ? (
        <RecordCostSummaryCard
          summary={costSummary}
          laborTakeaway={ownerLaborTakeaway}
        />
      ) : (
        <MemberRecordCostSummaryCard
          partsSubtotalCents={costSummary.partsSubtotal}
          commissionCents={memberCommissionCents}
        />
      )}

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
