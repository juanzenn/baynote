"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changePassword,
  signOut,
  updateDisplayName,
} from "@/lib/actions/auth";
import { updateWorkshopSettings } from "@/lib/actions/settings";
import { copy } from "@/lib/copy";
import { bpsToPercentString, centsToDollarString } from "@/lib/money";
import type { WorkshopProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";
import {
  changePasswordSchema,
  updateDisplayNameSchema,
  type ChangePasswordValues,
  type UpdateDisplayNameValues,
} from "@/lib/validations/auth";
import {
  workshopSettingsSchema,
  type WorkshopSettingsValues,
} from "@/lib/validations/settings";

const inputClass = "h-10 text-base";

export function DisplayNameForm({
  index,
  displayName,
}: {
  index: string;
  displayName: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<UpdateDisplayNameValues>({
    resolver: zodResolver(updateDisplayNameSchema),
    defaultValues: { displayName: displayName ?? "" },
  });

  return (
    <SettingsSection
      index={index}
      title={copy.settings.profile}
      hint={copy.settings.displayNameHint}
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => {
          startTransition(async () => {
            const result = await updateDisplayName(values);
            if (result.error) {
              toast.error(result.error);
              return;
            }
            toast.success(result.success);
          });
        })}
      >
        <Field
          id="displayName"
          label={copy.settings.displayName}
          className="sm:col-span-2"
          error={form.formState.errors.displayName?.message}
        >
          <Input
            id="displayName"
            className={inputClass}
            placeholder={copy.settings.displayNamePlaceholder}
            autoComplete="nickname"
            {...form.register("displayName")}
          />
        </Field>
        <Button
          type="submit"
          className="h-9 w-fit sm:col-span-2"
          disabled={pending}
        >
          {pending ? copy.common.loading : copy.settings.save}
        </Button>
      </form>
    </SettingsSection>
  );
}

export function WorkshopForm({
  index,
  profile,
}: {
  index: string;
  profile: WorkshopProfile;
}) {
  const [pending, startTransition] = useTransition();
  const form = useForm<WorkshopSettingsValues>({
    resolver: zodResolver(workshopSettingsSchema),
    defaultValues: {
      workshopName: profile.workshopName ?? "",
      markupPercent: bpsToPercentString(profile.partsMarkupBps),
      laborRateDollars: centsToDollarString(profile.defaultLaborRateCents),
    },
  });

  return (
    <SettingsSection index={index} title={copy.settings.workshop}>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => {
          startTransition(async () => {
            const result = await updateWorkshopSettings(values);
            if (result.error) {
              toast.error(result.error);
              return;
            }
            toast.success(result.success);
          });
        })}
      >
        <Field
          id="workshopName"
          label={copy.settings.workshopName}
          className="sm:col-span-2"
          error={form.formState.errors.workshopName?.message}
        >
          <Input
            id="workshopName"
            className={inputClass}
            placeholder={copy.settings.workshopNamePlaceholder}
            {...form.register("workshopName")}
          />
        </Field>
        <Field
          id="markupPercent"
          label={copy.settings.markup}
          hint={copy.settings.markupHint}
          error={form.formState.errors.markupPercent?.message}
        >
          <div className="relative">
            <Input
              id="markupPercent"
              inputMode="decimal"
              className={`${inputClass} numeric pr-10`}
              {...form.register("markupPercent")}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
              {copy.settings.markupSuffix}
            </span>
          </div>
        </Field>
        <Field
          id="laborRateDollars"
          label={copy.settings.laborRate}
          hint={copy.settings.laborRateHint}
          error={form.formState.errors.laborRateDollars?.message}
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
              {copy.settings.laborRatePrefix}
            </span>
            <Input
              id="laborRateDollars"
              inputMode="decimal"
              className={`${inputClass} numeric pl-7`}
              {...form.register("laborRateDollars")}
            />
          </div>
        </Field>
        <Button
          type="submit"
          className="h-9 w-fit sm:col-span-2"
          disabled={pending}
        >
          {pending ? copy.common.loading : copy.settings.save}
        </Button>
      </form>
    </SettingsSection>
  );
}

export function PasswordForm({ index }: { index: string }) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  return (
    <SettingsSection index={index} title={copy.settings.passwordSection}>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          startTransition(async () => {
            const result = await changePassword(values);
            if (result.error) {
              setFormError(result.error);
              toast.error(result.error);
              return;
            }
            form.reset();
            toast.success(result.success);
          });
        })}
      >
        <Field
          id="currentPassword"
          label={copy.settings.currentPassword}
          error={form.formState.errors.currentPassword?.message}
        >
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            {...form.register("currentPassword")}
          />
        </Field>
        <Field
          id="newPassword"
          label={copy.settings.newPassword}
          error={form.formState.errors.newPassword?.message}
        >
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("newPassword")}
          />
        </Field>
        <Field
          id="confirmNewPassword"
          label={copy.settings.confirmNewPassword}
          error={form.formState.errors.confirmNewPassword?.message}
        >
          <Input
            id="confirmNewPassword"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("confirmNewPassword")}
          />
        </Field>
        <div className="sm:col-span-2">
          <InlineError>{formError}</InlineError>
        </div>
        <Button
          type="submit"
          variant="secondary"
          className="h-9 w-fit sm:col-span-2"
          disabled={pending}
        >
          {pending ? copy.common.loading : copy.settings.changePassword}
        </Button>
      </form>
    </SettingsSection>
  );
}

export function AccountSignOutSection({ index }: { index: string }) {
  return (
    <SettingsSection index={index} title={copy.settings.account}>
      <form action={signOut}>
        <Button type="submit" variant="outline" className="h-9">
          {copy.auth.signOut}
        </Button>
      </form>
    </SettingsSection>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <InlineError>{error}</InlineError>
    </div>
  );
}
