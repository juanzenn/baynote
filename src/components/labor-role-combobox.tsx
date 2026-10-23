"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { createLaborRole } from "@/lib/actions/labor-roles";
import { copy } from "@/lib/copy";
import type { LaborRoleRow } from "@/lib/labor-role-types";
import { bpsToPercentString } from "@/lib/money";
import {
  laborRoleFormSchema,
  laborRoleToColumns,
  type LaborRoleFormValues,
} from "@/lib/validations/labor-roles";
import { cn } from "cn";

const inputClass = "h-10 text-base";
const NONE = "";

type LaborRoleComboboxProps = {
  id?: string;
  roles: LaborRoleRow[];
  value: string;
  onChange: (roleId: string, role?: LaborRoleRow) => void;
  /** Omit to hide inline creation (labor roles catalog is owner-only). */
  onRoleCreated?: (role: LaborRoleRow) => void;
  disabled?: boolean;
};

export function LaborRoleCombobox({
  id,
  roles,
  value,
  onChange,
  onRoleCreated,
  disabled,
}: LaborRoleComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [pending, startTransition] = useTransition();
  const createForm = useForm<LaborRoleFormValues>({
    resolver: zodResolver(laborRoleFormSchema),
    defaultValues: { name: "", sharePercent: "35.00" },
  });

  const selected = roles.find((role) => role.id === value) ?? null;
  const trimmedQuery = query.trim();

  const filtered = useMemo(() => {
    if (!trimmedQuery) return roles;
    const lower = trimmedQuery.toLowerCase();
    return roles.filter((role) => role.name.toLowerCase().includes(lower));
  }, [roles, trimmedQuery]);

  const exactMatch = roles.some(
    (role) => role.name.toLowerCase() === trimmedQuery.toLowerCase(),
  );
  const canCreate =
    Boolean(onRoleCreated) && trimmedQuery.length > 0 && !exactMatch;

  const resetCreate = () => {
    setCreating(false);
    createForm.reset({ name: "", sharePercent: "35.00" });
  };

  const close = () => {
    setOpen(false);
    setQuery("");
    resetCreate();
  };

  const selectNone = () => {
    onChange(NONE);
    close();
  };

  const selectRole = (role: LaborRoleRow) => {
    onChange(role.id, role);
    close();
  };

  const startCreate = (name: string) => {
    setCreating(true);
    createForm.reset({ name, sharePercent: "35.00" });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setQuery("");
          resetCreate();
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(inputClass, "w-full justify-between font-normal")}
        >
          <span className="truncate">
            {selected
              ? `${selected.name} · ${bpsToPercentString(selected.defaultShareBps)}${copy.laborAssignments.shareSuffix}`
              : copy.laborAssignments.rolePlaceholder}
          </span>
          <ChevronsUpDownIcon className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] p-2"
      >
        {creating ? (
          <form
            className="grid gap-2"
            onSubmit={createForm.handleSubmit((values) => {
              startTransition(async () => {
                const result = await createLaborRole(values);
                if ("error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                if (!("id" in result) || !result.id) {
                  toast.error(copy.laborRoles.errors.save);
                  return;
                }
                const columns = laborRoleToColumns(values);
                const role: LaborRoleRow = {
                  id: result.id,
                  name: columns.name,
                  defaultShareBps: columns.default_share_bps,
                  status: "active",
                };
                onRoleCreated?.(role);
                onChange(role.id, role);
                toast.success(result.success ?? copy.laborRoles.saved);
                close();
              });
            })}
          >
            <p className="text-sm font-medium">{copy.laborRoles.createInline}</p>
            <p className="text-xs text-muted-foreground">
              {copy.laborRoles.createInlineHint}
            </p>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id ?? "role"}-create-name`}>
                {copy.laborRoles.name}
              </Label>
              <Input
                id={`${id ?? "role"}-create-name`}
                className={inputClass}
                disabled={pending}
                {...createForm.register("name")}
              />
              <InlineError>
                {createForm.formState.errors.name?.message}
              </InlineError>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id ?? "role"}-create-share`}>
                {copy.laborRoles.share}
              </Label>
              <div className="relative">
                <Input
                  id={`${id ?? "role"}-create-share`}
                  className={`${inputClass} numeric pr-10`}
                  inputMode="decimal"
                  disabled={pending}
                  {...createForm.register("sharePercent")}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
                  {copy.laborRoles.shareSuffix}
                </span>
              </div>
              <InlineError>
                {createForm.formState.errors.sharePercent?.message}
              </InlineError>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="h-9" disabled={pending}>
                {pending ? copy.common.loading : copy.laborRoles.save}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={pending}
                onClick={resetCreate}
              >
                {copy.common.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-2">
            <Input
              className={inputClass}
              placeholder={copy.laborRoles.searchPlaceholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
            />
            <div className="max-h-56 overflow-y-auto">
              <button
                type="button"
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted",
                  value === NONE && "bg-muted",
                )}
                onClick={selectNone}
              >
                <CheckIcon
                  className={cn(
                    "size-4 shrink-0",
                    value === NONE ? "opacity-100" : "opacity-0",
                  )}
                />
                {copy.laborAssignments.rolePlaceholder}
              </button>
              {filtered.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted",
                    value === role.id && "bg-muted",
                  )}
                  onClick={() => selectRole(role)}
                >
                  <CheckIcon
                    className={cn(
                      "size-4 shrink-0",
                      value === role.id ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="truncate">
                    {role.name} · {bpsToPercentString(role.defaultShareBps)}
                    {copy.laborAssignments.shareSuffix}
                  </span>
                </button>
              ))}
              {filtered.length === 0 && !canCreate ? (
                <p className="px-2 py-2 text-sm text-muted-foreground">
                  {copy.laborRoles.noMatch}
                </p>
              ) : null}
              {canCreate ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium hover:bg-muted"
                  onClick={() => startCreate(trimmedQuery)}
                >
                  {copy.laborRoles.createInlineNamed(trimmedQuery)}
                </button>
              ) : null}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
