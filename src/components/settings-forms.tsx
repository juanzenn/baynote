"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
import {
  createWorkshopInvite,
  revokeWorkshopInvite,
  type TeamMember,
} from "@/lib/actions/team";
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

export function SettingsForms({
  profile,
  email,
  members,
  activeInviteExpiresAt,
}: {
  profile: WorkshopProfile;
  email: string | null;
  members: TeamMember[];
  activeInviteExpiresAt: string | null;
}) {
  const isOwner = profile.role === "owner";
  let section = 1;
  const nextIndex = () => String(section++).padStart(2, "0");

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <div className="grid gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
          {copy.settings.title}
        </h1>
        {email ? (
          <p className="numeric text-xs text-muted-foreground">
            {copy.settings.signedInAs} {email}
          </p>
        ) : null}
      </div>

      {profile.needsDisplayName ? (
        <p className="border border-border bg-muted/40 px-4 py-3 text-sm">
          {copy.settings.displayNameRequired}
        </p>
      ) : null}

      <DisplayNameForm
        index={nextIndex()}
        displayName={profile.displayName}
      />

      {isOwner ? (
        <WorkshopForm index={nextIndex()} profile={profile} />
      ) : null}

      {isOwner ? (
        <TeamSection
          index={nextIndex()}
          workshopId={profile.workshopId}
          members={members}
          activeInviteExpiresAt={activeInviteExpiresAt}
        />
      ) : null}

      <PasswordForm index={nextIndex()} />

      <Section index={nextIndex()} title={copy.settings.account}>
        <form action={signOut}>
          <Button type="submit" variant="outline" className="h-9">
            {copy.auth.signOut}
          </Button>
        </form>
      </Section>
    </div>
  );
}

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

function DisplayNameForm({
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
    <Section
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
    </Section>
  );
}

function WorkshopForm({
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
    <Section index={index} title={copy.settings.workshop}>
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
    </Section>
  );
}

type StoredInviteLink = {
  url: string;
  expiresAt: string;
};

function inviteStorageKey(workshopId: string) {
  return `baynote.invite.${workshopId}`;
}

function readStoredInviteLink(workshopId: string): StoredInviteLink | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(inviteStorageKey(workshopId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoredInviteLink;
    if (
      !parsed?.url ||
      !parsed?.expiresAt ||
      new Date(parsed.expiresAt).getTime() <= Date.now()
    ) {
      window.localStorage.removeItem(inviteStorageKey(workshopId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredInviteLink(workshopId: string, invite: StoredInviteLink) {
  window.localStorage.setItem(
    inviteStorageKey(workshopId),
    JSON.stringify(invite),
  );
}

function clearStoredInviteLink(workshopId: string) {
  window.localStorage.removeItem(inviteStorageKey(workshopId));
}

function TeamSection({
  index,
  workshopId,
  members,
  activeInviteExpiresAt,
}: {
  index: string;
  workshopId: string;
  members: TeamMember[];
  activeInviteExpiresAt: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(
    activeInviteExpiresAt,
  );

  useEffect(() => {
    if (!activeInviteExpiresAt) {
      clearStoredInviteLink(workshopId);
      setInviteUrl(null);
      setExpiresAt(null);
      return;
    }

    setExpiresAt(activeInviteExpiresAt);
    const stored = readStoredInviteLink(workshopId);
    if (stored) {
      setInviteUrl(stored.url);
      // Prefer server expiry if the invite was regenerated elsewhere.
      setExpiresAt(activeInviteExpiresAt);
    } else {
      setInviteUrl(null);
    }
  }, [workshopId, activeInviteExpiresAt]);

  return (
    <Section index={index} title={copy.team.title} hint={copy.team.hint}>
      <div className="grid gap-5">
        <div className="grid gap-2">
          <p className="text-sm font-medium">{copy.team.members}</p>
          <ul className="divide-y divide-border border border-border">
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
              >
                <div className="grid gap-0.5">
                  <span className="text-sm font-medium">
                    {member.displayName?.trim() || copy.settings.displayNamePlaceholder}
                  </span>
                  {member.email ? (
                    <span className="numeric text-xs text-muted-foreground">
                      {member.email}
                    </span>
                  ) : null}
                </div>
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  {member.role === "owner"
                    ? copy.team.roleOwner
                    : copy.team.roleMember}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-3 border-t border-border pt-4">
          <p className="text-sm font-medium">{copy.team.invite}</p>
          {expiresAt && !inviteUrl ? (
            <p className="text-sm text-muted-foreground">
              {copy.team.inviteActiveMissingLink} · {copy.team.expiresAt}{" "}
              <span className="numeric">
                {new Date(expiresAt).toLocaleString("es")}
              </span>
            </p>
          ) : null}
          {inviteUrl ? (
            <div className="grid gap-2">
              <p className="text-sm text-primary">{copy.team.created}</p>
              <Input
                readOnly
                className={`${inputClass} numeric text-xs`}
                value={inviteUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="h-9"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(inviteUrl);
                      toast.success(copy.team.copied);
                    } catch {
                      toast.error(copy.team.errors.copy);
                    }
                  }}
                >
                  {copy.team.copyLink}
                </Button>
              </div>
              {expiresAt ? (
                <p className="text-xs text-muted-foreground">
                  {copy.team.expiresAt}{" "}
                  <span className="numeric">
                    {new Date(expiresAt).toLocaleString("es")}
                  </span>
                </p>
              ) : null}
            </div>
          ) : !expiresAt ? (
            <p className="text-sm text-muted-foreground">{copy.team.noInvite}</p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-9"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const result = await createWorkshopInvite();
                  if ("error" in result) {
                    toast.error(result.error);
                    return;
                  }
                  const next = {
                    url: result.invite.url,
                    expiresAt: result.invite.expiresAt,
                  };
                  writeStoredInviteLink(workshopId, next);
                  setInviteUrl(next.url);
                  setExpiresAt(next.expiresAt);
                  toast.success(copy.team.created);
                });
              }}
            >
              {pending
                ? copy.common.loading
                : expiresAt
                  ? copy.team.regenerateInvite
                  : copy.team.createInvite}
            </Button>
            {expiresAt ? (
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await revokeWorkshopInvite();
                    if ("error" in result) {
                      toast.error(result.error);
                      return;
                    }
                    clearStoredInviteLink(workshopId);
                    setInviteUrl(null);
                    setExpiresAt(null);
                    toast.success(result.success);
                  });
                }}
              >
                {copy.team.revokeInvite}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </Section>
  );
}

function PasswordForm({ index }: { index: string }) {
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
    <Section index={index} title={copy.settings.passwordSection}>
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
    </Section>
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
