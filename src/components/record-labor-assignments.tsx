"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDownIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { LaborRoleCombobox } from "@/components/labor-role-combobox";
import { Button } from "@/components/ui/button";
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
import { cn } from "cn";

const inputClass = "h-10 text-base";
const NONE = "__none__";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function assignmentDisplayName(row: LaborAssignmentRow): string {
  if (row.memberDisplayName?.trim()) {
    return row.memberDisplayName.trim();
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
    sharePercent: "",
  };
}

function toFormValues(row: LaborAssignmentRow): LaborAssignmentFormValues {
  return {
    laborRoleId: row.laborRoleId ?? "",
    memberUserId: row.memberUserId ?? "",
    sharePercent: bpsToPercentString(row.shareBps),
  };
}

function AssignmentForm({
  laborEntryId,
  roles,
  members,
  assignment,
  onRoleCreated,
  onDone,
}: {
  laborEntryId: string;
  roles: LaborRoleRow[];
  members: AssignmentMemberOption[];
  assignment?: LaborAssignmentRow;
  onRoleCreated: (role: LaborRoleRow) => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<LaborAssignmentFormValues>({
    resolver: zodResolver(laborAssignmentFormSchema),
    defaultValues: assignment ? toFormValues(assignment) : emptyValues(),
  });

  return (
    <form
      className="grid gap-3 rounded-lg border border-border bg-muted/20 p-3"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = assignment
            ? await updateLaborAssignment(assignment.id, values)
            : await createLaborAssignment(laborEntryId, values);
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
        id={`assignment-role-${laborEntryId}`}
        label={copy.laborAssignments.role}
        error={form.formState.errors.laborRoleId?.message}
      >
        <Controller
          control={form.control}
          name="laborRoleId"
          render={({ field }) => (
            <LaborRoleCombobox
              id={`assignment-role-${laborEntryId}`}
              roles={roles}
              value={field.value ?? ""}
              disabled={pending}
              onChange={(roleId, role) => {
                field.onChange(roleId);
                if (role) {
                  form.setValue(
                    "sharePercent",
                    bpsToPercentString(role.defaultShareBps),
                    { shouldValidate: true },
                  );
                }
              }}
              onRoleCreated={onRoleCreated}
            />
          )}
        />
      </Field>

      <Field
        id={`assignment-member-${laborEntryId}`}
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
                field.onChange(value === NONE ? "" : value);
              }}
            >
              <SelectTrigger
                id={`assignment-member-${laborEntryId}`}
                className={inputClass}
              >
                <SelectValue
                  placeholder={copy.laborAssignments.memberPlaceholder}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>
                  {copy.laborAssignments.memberPlaceholder}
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
        id={`assignment-share-${laborEntryId}`}
        label={copy.laborAssignments.share}
        error={form.formState.errors.sharePercent?.message}
      >
        <div className="relative max-w-[12rem]">
          <Input
            id={`assignment-share-${laborEntryId}`}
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
          {pending ? copy.common.loading : copy.laborAssignments.save}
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

/**
 * Per labor-line assignment disclosure: people/roles/% of this line's cost.
 */
export function LaborEntryAssignments({
  laborEntryId,
  assignments,
  roles: initialRoles,
  members,
  laborLineCents,
}: {
  laborEntryId: string;
  assignments: LaborAssignmentRow[];
  roles: LaborRoleRow[];
  members: AssignmentMemberOption[];
  laborLineCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"list" | "add" | string>("list");
  const [createdRoles, setCreatedRoles] = useState<LaborRoleRow[]>([]);
  const roles = useMemo(() => {
    const seen = new Set(initialRoles.map((role) => role.id));
    return [
      ...initialRoles,
      ...createdRoles.filter((role) => !seen.has(role.id)),
    ];
  }, [initialRoles, createdRoles]);
  const totalShareBps = assignments.reduce((sum, row) => sum + row.shareBps, 0);

  return (
    <div className="grid gap-2 border-t border-border pt-2">
      <Button
        type="button"
        variant="ghost"
        className="h-8 justify-between px-2 text-muted-foreground"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{copy.laborAssignments.toggle(assignments.length)}</span>
        <ChevronDownIcon
          className={cn(
            "size-4 transition-transform",
            open && "rotate-180",
          )}
        />
      </Button>

      {open ? (
        <div className="grid gap-3">
          <p className="text-xs text-muted-foreground">
            {copy.laborAssignments.hint}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>
              {copy.laborAssignments.laborBase}:{" "}
              <span className="numeric text-foreground">
                {formatUsd(laborLineCents)}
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

          {mode === "list" ? (
            <div>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => setMode("add")}
              >
                {copy.laborAssignments.add}
              </Button>
            </div>
          ) : null}

          {mode === "add" ? (
            <AssignmentForm
              laborEntryId={laborEntryId}
              roles={roles}
              members={members}
              onRoleCreated={(role) => {
                setCreatedRoles((prev) =>
                  prev.some((existing) => existing.id === role.id)
                    ? prev
                    : [...prev, role],
                );
              }}
              onDone={() => setMode("list")}
            />
          ) : null}

          {assignments.length === 0 && mode === "list" ? (
            <p className="text-sm text-muted-foreground">
              {copy.laborAssignments.empty}
            </p>
          ) : null}

          <ul className="grid gap-2">
            {assignments.map((row) => {
              const amount = laborShareCents(laborLineCents, row.shareBps);
              if (mode === row.id) {
                return (
                  <li key={row.id}>
                    <AssignmentForm
                      laborEntryId={laborEntryId}
                      roles={roles}
                      members={members}
                      assignment={row}
                      onRoleCreated={(role) => {
                        setCreatedRoles((prev) =>
                          prev.some((existing) => existing.id === role.id)
                            ? prev
                            : [...prev, role],
                        );
                      }}
                      onDone={() => setMode("list")}
                    />
                  </li>
                );
              }
              return (
                <li
                  key={row.id}
                  className="grid gap-2 rounded-md border border-border p-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="grid gap-0.5">
                      <p className="font-medium">
                        {assignmentDisplayName(row)}
                      </p>
                      {row.laborRoleName ? (
                        <p className="text-muted-foreground">
                          {row.laborRoleName}
                        </p>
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
                      <ConfirmDeleteDialog
                        trigger={
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-9 text-destructive"
                          >
                            {copy.laborAssignments.remove}
                          </Button>
                        }
                        title={copy.laborAssignments.removeConfirmTitle}
                        description={copy.laborAssignments.removeConfirmBody}
                        actionLabel={copy.laborAssignments.removeConfirmAction}
                        fallbackError={copy.laborAssignments.errors.remove}
                        onConfirm={async () => {
                          const result = await deleteLaborAssignment(row.id);
                          if (!("error" in result && result.error)) {
                            router.refresh();
                          }
                          return result;
                        }}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
