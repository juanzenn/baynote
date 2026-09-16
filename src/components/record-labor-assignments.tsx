"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createLaborAssignment,
  deleteLaborAssignment,
  updateLaborAssignment,
  type AssignmentMemberOption,
} from "@/lib/actions/labor-assignments";
import { laborShareCents } from "@/lib/calculations/labor-share";
import { copy } from "@/lib/copy";
import type { LaborAssignmentRow } from "@/lib/labor-assignment-types";
import type { LaborRoleRow } from "@/lib/labor-role-types";
import { bpsToPercentString, centsToDollarString } from "@/lib/money";
import {
  laborAssignmentFormSchema,
  type LaborAssignmentFormValues,
} from "@/lib/validations/labor-assignments";

const inputClass = "h-10 text-base";
const NONE = "__none__";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function assignmentDisplayName(row: LaborAssignmentRow): string {
  if (row.memberDisplayName?.trim()) {
    return row.memberDisplayName.trim();
  }
  if (row.workerName?.trim()) {
    return row.workerName.trim();
  }
  return "—";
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

function emptyValues(): LaborAssignmentFormValues {
  return {
    laborRoleId: "",
    memberUserId: "",
    workerName: "",
    sharePercent: "",
  };
}

function toFormValues(row: LaborAssignmentRow): LaborAssignmentFormValues {
  return {
    laborRoleId: row.laborRoleId ?? "",
    memberUserId: row.memberUserId ?? "",
    workerName: row.workerName ?? "",
    sharePercent: bpsToPercentString(row.shareBps),
  };
}

function AssignmentForm({
  recordId,
  roles,
  members,
  assignment,
  onDone,
}: {
  recordId: string;
  roles: LaborRoleRow[];
  members: AssignmentMemberOption[];
  assignment?: LaborAssignmentRow;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<LaborAssignmentFormValues>({
    resolver: zodResolver(laborAssignmentFormSchema),
    defaultValues: assignment ? toFormValues(assignment) : emptyValues(),
  });

  const applyRoleDefault = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId);
    if (role) {
      form.setValue("sharePercent", bpsToPercentString(role.defaultShareBps), {
        shouldValidate: true,
      });
    }
  };

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-4"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = assignment
            ? await updateLaborAssignment(assignment.id, values)
            : await createLaborAssignment(recordId, values);
          if ("error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(
            "success" in result
              ? result.success
              : copy.laborAssignments.saved,
          );
          onDone();
          router.refresh();
        });
      })}
    >
      <p className="text-sm font-medium">
        {assignment ? copy.laborAssignments.edit : copy.laborAssignments.add}
      </p>

      <Field
        id="assignment-role"
        label={copy.laborAssignments.role}
        error={form.formState.errors.laborRoleId?.message}
      >
        <Controller
          control={form.control}
          name="laborRoleId"
          render={({ field }) => (
            <Select
              value={field.value || NONE}
              onValueChange={(value) => {
                const next = value === NONE ? "" : value;
                field.onChange(next);
                if (next) {
                  applyRoleDefault(next);
                }
              }}
            >
              <SelectTrigger id="assignment-role" className={inputClass}>
                <SelectValue
                  placeholder={copy.laborAssignments.rolePlaceholder}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>
                  {copy.laborAssignments.rolePlaceholder}
                </SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role.id} value={role.id}>
                    {role.name} · {bpsToPercentString(role.defaultShareBps)}
                    {copy.laborAssignments.shareSuffix}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>

      <Field
        id="assignment-member"
        label={copy.laborAssignments.member}
        error={form.formState.errors.memberUserId?.message}
      >
        <Controller
          control={form.control}
          name="memberUserId"
          render={({ field }) => (
            <Select
              value={field.value || NONE}
              onValueChange={(value) => {
                const next = value === NONE ? "" : value;
                field.onChange(next);
                if (next) {
                  form.setValue("workerName", "");
                }
              }}
            >
              <SelectTrigger id="assignment-member" className={inputClass}>
                <SelectValue
                  placeholder={copy.laborAssignments.memberPlaceholder}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>
                  {copy.laborAssignments.memberNone}
                </SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.userId} value={member.userId}>
                    {member.displayName?.trim() ||
                      copy.settings.displayNamePlaceholder}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </Field>

      <Field
        id="assignment-worker-name"
        label={copy.laborAssignments.workerName}
        error={form.formState.errors.workerName?.message}
      >
        <Input
          id="assignment-worker-name"
          className={inputClass}
          placeholder={copy.laborAssignments.workerNamePlaceholder}
          {...form.register("workerName", {
            onChange: () => {
              if (form.getValues("workerName").trim()) {
                form.setValue("memberUserId", "");
              }
            },
          })}
        />
        <p className="text-xs text-muted-foreground">
          {copy.laborAssignments.workerNameHint}
        </p>
      </Field>

      <Field
        id="assignment-share"
        label={copy.laborAssignments.share}
        error={form.formState.errors.sharePercent?.message}
      >
        <div className="relative max-w-[12rem]">
          <Input
            id="assignment-share"
            className={`${inputClass} numeric pr-10`}
            inputMode="decimal"
            {...form.register("sharePercent")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
            {copy.laborAssignments.shareSuffix}
          </span>
        </div>
      </Field>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-10" disabled={pending}>
          {copy.laborAssignments.save}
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

function RemoveAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-9 text-destructive"
          disabled={pending}
        >
          {copy.laborAssignments.remove}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {copy.laborAssignments.removeConfirmTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {copy.laborAssignments.removeConfirmBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await deleteLaborAssignment(assignmentId);
                if ("error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(
                  "success" in result
                    ? result.success
                    : copy.laborAssignments.removed,
                );
                router.refresh();
              });
            }}
          >
            {copy.laborAssignments.removeConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function RecordLaborAssignmentsSection({
  recordId,
  assignments,
  roles,
  members,
  laborTotalCents,
}: {
  recordId: string;
  assignments: LaborAssignmentRow[];
  roles: LaborRoleRow[];
  members: AssignmentMemberOption[];
  laborTotalCents: number;
}) {
  const [mode, setMode] = useState<"list" | "add" | string>("list");
  const totalShareBps = assignments.reduce((sum, row) => sum + row.shareBps, 0);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="grid gap-1">
          <CardTitle>{copy.laborAssignments.section}</CardTitle>
          <p className="text-sm font-normal text-muted-foreground">
            {copy.laborAssignments.hint}
          </p>
        </div>
        {mode === "list" ? (
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={() => setMode("add")}
          >
            {copy.laborAssignments.add}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>
            {copy.laborAssignments.laborBase}:{" "}
            <span className="numeric text-foreground">
              {formatUsd(laborTotalCents)}
            </span>
          </span>
          {assignments.length > 0 ? (
            <span>
              {copy.laborAssignments.totalShare}:{" "}
              <span className="numeric text-foreground">
                {bpsToPercentString(totalShareBps)}
                {copy.laborAssignments.shareSuffix}
              </span>
            </span>
          ) : null}
        </div>

        {mode === "add" ? (
          <AssignmentForm
            recordId={recordId}
            roles={roles}
            members={members}
            onDone={() => setMode("list")}
          />
        ) : null}

        {assignments.length === 0 && mode === "list" ? (
          <p className="text-sm text-muted-foreground">
            {copy.laborAssignments.empty}
          </p>
        ) : null}

        <ul className="grid gap-3">
          {assignments.map((row) => {
            const amount = laborShareCents(laborTotalCents, row.shareBps);
            if (mode === row.id) {
              return (
                <li key={row.id}>
                  <AssignmentForm
                    recordId={recordId}
                    roles={roles}
                    members={members}
                    assignment={row}
                    onDone={() => setMode("list")}
                  />
                </li>
              );
            }
            return (
              <li
                key={row.id}
                className="grid gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-0.5">
                    <p className="font-medium">{assignmentDisplayName(row)}</p>
                    {row.laborRoleName ? (
                      <p className="text-muted-foreground">{row.laborRoleName}</p>
                    ) : null}
                  </div>
                  <p className="numeric font-medium">{formatUsd(amount)}</p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  <span>
                    {copy.laborAssignments.share}:{" "}
                    <span className="numeric text-foreground">
                      {bpsToPercentString(row.shareBps)}
                      {copy.laborAssignments.shareSuffix}
                    </span>
                  </span>
                  <span>
                    {copy.laborAssignments.amount}:{" "}
                    <span className="numeric text-foreground">
                      {formatUsd(amount)}
                    </span>
                  </span>
                </div>
                {mode === "list" ? (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9"
                      onClick={() => setMode(row.id)}
                    >
                      {copy.common.edit}
                    </Button>
                    <RemoveAssignmentButton assignmentId={row.id} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
