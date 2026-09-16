"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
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
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  archiveLaborRole,
  createLaborRole,
  restoreLaborRole,
  updateLaborRole,
} from "@/lib/actions/labor-roles";
import { copy } from "@/lib/copy";
import type { LaborRoleRow } from "@/lib/labor-role-types";
import { bpsToPercentString } from "@/lib/money";
import {
  laborRoleFormSchema,
  type LaborRoleFormValues,
} from "@/lib/validations/labor-roles";

const inputClass = "h-10 text-base";

function Section({
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border border-border">
      <div className="flex items-baseline gap-3 bg-foreground px-4 py-3 text-background">
        <span className="stat-value text-2xl">{index}</span>
        <div className="grid gap-0.5">
          <h2 className="heading-section">{title}</h2>
          {hint ? (
            <p className="text-[11px] text-background/70">{hint}</p>
          ) : null}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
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

function RoleForm({
  role,
  onDone,
}: {
  role?: LaborRoleRow;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const form = useForm<LaborRoleFormValues>({
    resolver: zodResolver(laborRoleFormSchema),
    defaultValues: role
      ? {
          name: role.name,
          sharePercent: bpsToPercentString(role.defaultShareBps),
        }
      : { name: "", sharePercent: "35.00" },
  });

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-3"
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          const result = role
            ? await updateLaborRole(role.id, values)
            : await createLaborRole(values);
          if ("error" in result && result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(
            "success" in result ? result.success : copy.laborRoles.saved,
          );
          onDone();
          router.refresh();
        });
      })}
    >
      <p className="text-sm font-medium">
        {role ? copy.laborRoles.edit : copy.laborRoles.add}
      </p>
      <Field
        id="labor-role-name"
        label={copy.laborRoles.name}
        error={form.formState.errors.name?.message}
      >
        <Input
          id="labor-role-name"
          className={inputClass}
          placeholder={copy.laborRoles.namePlaceholder}
          {...form.register("name")}
        />
      </Field>
      <Field
        id="labor-role-share"
        label={copy.laborRoles.share}
        error={form.formState.errors.sharePercent?.message}
      >
        <div className="relative">
          <Input
            id="labor-role-share"
            className={`${inputClass} numeric pr-10`}
            inputMode="decimal"
            {...form.register("sharePercent")}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
            {copy.laborRoles.shareSuffix}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {copy.laborRoles.shareHint}
        </p>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-9" disabled={pending}>
          {copy.laborRoles.save}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          disabled={pending}
          onClick={onDone}
        >
          {copy.common.cancel}
        </Button>
      </div>
    </form>
  );
}

function ArchiveRoleButton({ roleId }: { roleId: string }) {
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
          {copy.laborRoles.archive}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {copy.laborRoles.archiveConfirmTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {copy.laborRoles.archiveConfirmBody}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copy.common.cancel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const result = await archiveLaborRole(roleId);
                if ("error" in result && result.error) {
                  toast.error(result.error);
                  return;
                }
                toast.success(
                  "success" in result
                    ? result.success
                    : copy.laborRoles.archived,
                );
                router.refresh();
              });
            }}
          >
            {copy.laborRoles.archiveConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function LaborRolesSection({
  index,
  roles,
}: {
  index: string;
  roles: LaborRoleRow[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"list" | "add" | string>("list");
  const [pending, startTransition] = useTransition();

  return (
    <Section
      index={index}
      title={copy.laborRoles.title}
      hint={copy.laborRoles.hint}
    >
      <div className="grid gap-4">
        {mode === "list" ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-9"
              onClick={() => setMode("add")}
            >
              {copy.laborRoles.add}
            </Button>
          </div>
        ) : null}

        {mode === "add" ? (
          <RoleForm onDone={() => setMode("list")} />
        ) : null}

        {roles.length === 0 && mode === "list" ? (
          <p className="text-sm text-muted-foreground">{copy.laborRoles.empty}</p>
        ) : null}

        <ul className="grid gap-3">
          {roles.map((role) => {
            if (mode === role.id) {
              return (
                <li key={role.id}>
                  <RoleForm role={role} onDone={() => setMode("list")} />
                </li>
              );
            }
            return (
              <li
                key={role.id}
                className="grid gap-2 border border-border px-3 py-2.5 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-0.5">
                    <p className="font-medium">{role.name}</p>
                    <p className="numeric text-muted-foreground">
                      {bpsToPercentString(role.defaultShareBps)}
                      {copy.laborRoles.shareSuffix}
                    </p>
                  </div>
                  {role.status === "archived" ? (
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">
                      {copy.laborRoles.statusArchived}
                    </span>
                  ) : null}
                </div>
                {mode === "list" ? (
                  <div className="flex flex-wrap gap-1">
                    {role.status === "active" ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-9"
                          onClick={() => setMode(role.id)}
                        >
                          {copy.common.edit}
                        </Button>
                        <ArchiveRoleButton roleId={role.id} />
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9"
                        disabled={pending}
                        onClick={() => {
                          startTransition(async () => {
                            const result = await restoreLaborRole(role.id);
                            if ("error" in result && result.error) {
                              toast.error(result.error);
                              return;
                            }
                            toast.success(
                              "success" in result
                                ? result.success
                                : copy.laborRoles.restored,
                            );
                            router.refresh();
                          });
                        }}
                      >
                        {copy.laborRoles.restore}
                      </Button>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
