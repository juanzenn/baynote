"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { JobLineLockIcon } from "@/components/job-line-lock-icon";
import { LaborEntryAssignments } from "@/components/record-labor-assignments";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AssignmentMemberOption } from "@/lib/actions/labor-assignments";
import {
  createLaborEntry,
  deleteLaborEntry,
  updateLaborEntry,
} from "@/lib/actions/labor";
import { laborLineCents } from "@/lib/calculations/labor";
import { copy } from "@/lib/copy";
import type { JobLineLockStatus } from "@/lib/job-line-lock-status";
import {
  groupAssignmentsByLaborEntry,
  type LaborAssignmentRow,
} from "@/lib/labor-assignment-types";
import type { LaborRow } from "@/lib/labor";
import type { LaborRoleRow } from "@/lib/labor-role-types";
import { centsToDollarString } from "@/lib/money";
import {
  durationToHoursMinutes,
  hourlyRateCentsToDollars,
  laborFormSchema,
  type LaborFormValues,
} from "@/lib/validations/labor";

const inputClass = "h-10 text-base";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function formatDuration(minutes: number): string {
  const h = Math.trunc(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

function emptyValues(defaultRateCents: number): LaborFormValues {
  return {
    description: "",
    hours: "1",
    minutes: "0",
    hourlyRateDollars: hourlyRateCentsToDollars(defaultRateCents),
    notes: "",
  };
}

function toFormValues(row: LaborRow): LaborFormValues {
  const { hours, minutes } = durationToHoursMinutes(row.durationMinutes);
  return {
    description: row.description,
    hours,
    minutes,
    hourlyRateDollars: hourlyRateCentsToDollars(row.hourlyRateCents),
    notes: row.notes ?? "",
  };
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <InlineError>{error}</InlineError>
    </div>
  );
}

function LaborForm({
  recordId,
  defaultRateCents,
  entry,
  onDone,
}: {
  recordId: string;
  defaultRateCents: number;
  entry?: LaborRow;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<LaborFormValues>({
    resolver: zodResolver(laborFormSchema),
    defaultValues: entry ? toFormValues(entry) : emptyValues(defaultRateCents),
  });

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-4"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = entry
            ? await updateLaborEntry(entry.id, values)
            : await createLaborEntry(recordId, values);
          if (result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(result.success);
          onDone();
          router.refresh();
        });
      })}
    >
      <p className="text-sm font-medium">
        {entry ? copy.labor.edit : copy.labor.add}
      </p>
      <Field
        id="labor-description"
        label={copy.labor.description}
        error={form.formState.errors.description?.message}
      >
        <Input
          id="labor-description"
          className={inputClass}
          {...form.register("description")}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          id="labor-hours"
          label={copy.labor.hours}
          error={form.formState.errors.hours?.message}
        >
          <Input
            id="labor-hours"
            className={`${inputClass} numeric`}
            inputMode="numeric"
            {...form.register("hours")}
          />
        </Field>
        <Field
          id="labor-minutes"
          label={copy.labor.minutes}
          error={form.formState.errors.minutes?.message}
        >
          <Input
            id="labor-minutes"
            className={`${inputClass} numeric`}
            inputMode="numeric"
            {...form.register("minutes")}
          />
        </Field>
        <Field
          id="labor-rate"
          label={copy.labor.hourlyRate}
          error={form.formState.errors.hourlyRateDollars?.message}
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
              $
            </span>
            <Input
              id="labor-rate"
              className={`${inputClass} numeric pl-7`}
              inputMode="decimal"
              {...form.register("hourlyRateDollars")}
            />
          </div>
        </Field>
      </div>
      <Field
        id="labor-notes"
        label={copy.labor.notes}
        error={form.formState.errors.notes?.message}
      >
        <Textarea id="labor-notes" rows={2} {...form.register("notes")} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.labor.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10"
          disabled={pending}
          onClick={onDone}
        >
          {copy.common.cancel}
        </Button>
      </div>
    </form>
  );
}

function RemoveLaborButton({ laborId }: { laborId: string }) {
  const router = useRouter();

  return (
    <ConfirmDeleteDialog
      trigger={
        <Button type="button" variant="ghost" className="h-9 text-destructive">
          {copy.labor.remove}
        </Button>
      }
      title={copy.labor.removeConfirmTitle}
      description={copy.labor.removeConfirmBody}
      actionLabel={copy.labor.removeConfirmAction}
      fallbackError={copy.labor.errors.remove}
      onConfirm={async () => {
        const result = await deleteLaborEntry(laborId);
        if (!result.error) {
          router.refresh();
        }
        return result;
      }}
    />
  );
}

export function RecordLaborSection({
  recordId,
  entries,
  defaultRateCents,
  assignments,
  roles: initialRoles,
  members,
  canManageAssignments = false,
  canCreateRoles = false,
  lineLocks = {},
}: {
  recordId: string;
  entries: LaborRow[];
  defaultRateCents: number;
  assignments: LaborAssignmentRow[];
  roles: LaborRoleRow[];
  members: AssignmentMemberOption[];
  canManageAssignments?: boolean;
  /** Inline labor-role creation is owner-only (ADR 0005). */
  canCreateRoles?: boolean;
  lineLocks?: Record<string, JobLineLockStatus>;
}) {
  const [mode, setMode] = useState<"list" | "add" | string>("list");
  const [createdRoles, setCreatedRoles] = useState<LaborRoleRow[]>([]);
  const byEntry = useMemo(
    () => groupAssignmentsByLaborEntry(assignments),
    [assignments],
  );
  const roles = useMemo(() => {
    const seen = new Set(initialRoles.map((role) => role.id));
    return [
      ...initialRoles,
      ...createdRoles.filter((role) => !seen.has(role.id)),
    ];
  }, [initialRoles, createdRoles]);

  const handleRoleCreated = (role: LaborRoleRow) => {
    setCreatedRoles((prev) =>
      prev.some((existing) => existing.id === role.id) ? prev : [...prev, role],
    );
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{copy.labor.section}</CardTitle>
        {mode === "list" ? (
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={() => setMode("add")}
          >
            {copy.labor.add}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4">
        {mode === "add" ? (
          <LaborForm
            recordId={recordId}
            defaultRateCents={defaultRateCents}
            onDone={() => setMode("list")}
          />
        ) : null}

        {entries.length === 0 && mode === "list" ? (
          <p className="text-sm text-muted-foreground">{copy.labor.empty}</p>
        ) : null}

        <ul className="grid gap-3">
          {entries.map((entry) => {
            const line = laborLineCents(
              entry.durationMinutes,
              entry.hourlyRateCents,
            );
            const lock = lineLocks[entry.id];
            if (mode === entry.id && !lock) {
              return (
                <li key={entry.id}>
                  <LaborForm
                    recordId={recordId}
                    defaultRateCents={defaultRateCents}
                    entry={entry}
                    onDone={() => setMode("list")}
                  />
                </li>
              );
            }
            return (
              <li
                key={entry.id}
                className="grid gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <p className="font-medium">{entry.description}</p>
                    {lock ? (
                      <JobLineLockIcon status={lock} kind="labor" />
                    ) : null}
                  </div>
                  <p className="numeric font-medium">{formatUsd(line)}</p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  <span>
                    {copy.labor.duration}:{" "}
                    <span className="numeric text-foreground">
                      {formatDuration(entry.durationMinutes)}
                    </span>
                  </span>
                  <span>
                    {copy.labor.hourlyRate}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(entry.hourlyRateCents)}
                    </span>
                  </span>
                  <span>
                    {copy.labor.lineTotal}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(line)}
                    </span>
                  </span>
                </div>
                {entry.notes ? (
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {entry.notes}
                  </p>
                ) : null}
                {mode === "list" && !lock ? (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9"
                      onClick={() => setMode(entry.id)}
                    >
                      {copy.common.edit}
                    </Button>
                    <RemoveLaborButton laborId={entry.id} />
                  </div>
                ) : null}
                {mode === "list" ? (
                  <LaborEntryAssignments
                    laborEntryId={entry.id}
                    assignments={byEntry.get(entry.id) ?? []}
                    roles={roles}
                    members={members}
                    laborLineCents={line}
                    canManageAssignments={canManageAssignments && !lock}
                    onRoleCreated={canCreateRoles ? handleRoleCreated : undefined}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
