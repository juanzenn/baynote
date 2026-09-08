"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, signOut } from "@/lib/actions/auth";
import { updateWorkshopSettings } from "@/lib/actions/settings";
import { copy } from "@/lib/copy";
import { bpsToPercentString, centsToDollarString } from "@/lib/money";
import type { WorkshopProfile } from "@/lib/profile";
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/lib/validations/auth";
import {
  workshopSettingsSchema,
  type WorkshopSettingsValues,
} from "@/lib/validations/settings";

const inputClass = "h-10 text-base";

export function SettingsForms({
  profile,
  email,
}: {
  profile: WorkshopProfile;
  email: string | null;
}) {
  return (
    <div className="mx-auto grid max-w-xl gap-6">
      <div>
        <h1 className="text-3xl font-medium">{copy.settings.title}</h1>
        {email ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {copy.settings.signedInAs} <span className="numeric">{email}</span>
          </p>
        ) : null}
      </div>
      <WorkshopForm profile={profile} />
      <PasswordForm />
      <Card>
        <CardHeader>
          <CardTitle>{copy.settings.account}</CardTitle>
          <CardDescription>{copy.auth.signOut}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={signOut}>
            <Button type="submit" variant="outline" className="h-10">
              {copy.auth.signOut}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function WorkshopForm({ profile }: { profile: WorkshopProfile }) {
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
    <Card>
      <CardHeader>
        <CardTitle>{copy.settings.workshop}</CardTitle>
        <CardDescription>{copy.settings.markupHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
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
          <Button type="submit" className="h-10" disabled={pending}>
            {pending ? copy.common.loading : copy.settings.save}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordForm() {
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
    <Card>
      <CardHeader>
        <CardTitle>{copy.settings.passwordSection}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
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
          {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
          <Button type="submit" variant="secondary" className="h-10" disabled={pending}>
            {pending ? copy.common.loading : copy.settings.changePassword}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
