"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { InlineError } from "@/components/ui/inline-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp, requestPasswordReset, updatePasswordFromRecovery } from "@/lib/actions/auth";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  forgotPasswordSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  type ForgotPasswordValues,
  type SignInValues,
  type SignUpValues,
  type UpdatePasswordValues,
} from "@/lib/validations/auth";

const inputClass = "h-10 text-base";

export function SignInForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <AuthCard
      title={copy.auth.signIn}
      description={copy.tagline}
      footer={
        <p>
          {copy.auth.noAccount}{" "}
          <Link className="font-medium text-primary underline-offset-4 hover:underline" href={routes.signUp}>
            {copy.auth.signUp}
          </Link>
        </p>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          startTransition(async () => {
            const result = await signIn(values);
            if (result?.error) {
              setFormError(result.error);
            }
          });
        })}
      >
        <Field
          id="email"
          label={copy.auth.email}
          error={form.formState.errors.email?.message}
        >
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className={inputClass}
            {...form.register("email")}
          />
        </Field>
        <Field
          id="password"
          label={copy.auth.password}
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            {...form.register("password")}
          />
        </Field>
        <p className="text-right text-sm">
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href={routes.forgotPassword}
          >
            {copy.auth.forgotPassword}
          </Link>
        </p>
        <InlineError>{formError}</InlineError>
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.auth.submitSignIn}
        </Button>
      </form>
    </AuthCard>
  );
}

export function SignUpForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      workshopName: "",
      markupPercent: "0",
      laborRateDollars: "0",
    },
  });

  return (
    <AuthCard
      title={copy.auth.signUp}
      description={copy.tagline}
      footer={
        <p>
          {copy.auth.hasAccount}{" "}
          <Link className="font-medium text-primary underline-offset-4 hover:underline" href={routes.signIn}>
            {copy.auth.signIn}
          </Link>
        </p>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          setInfo(null);
          startTransition(async () => {
            const result = await signUp(values);
            if (result?.error) {
              setFormError(result.error);
            }
            if (result?.info) {
              setInfo(result.info);
            }
          });
        })}
      >
        <Field
          id="email"
          label={copy.auth.email}
          error={form.formState.errors.email?.message}
        >
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className={inputClass}
            {...form.register("email")}
          />
        </Field>
        <Field
          id="displayName"
          label={copy.auth.displayName}
          hint={copy.auth.displayNameHint}
          error={form.formState.errors.displayName?.message}
        >
          <Input
            id="displayName"
            className={inputClass}
            placeholder={copy.auth.displayNamePlaceholder}
            autoComplete="nickname"
            {...form.register("displayName")}
          />
        </Field>
        <Field
          id="password"
          label={copy.auth.password}
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("password")}
          />
        </Field>
        <Field
          id="confirmPassword"
          label={copy.auth.confirmPassword}
          error={form.formState.errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("confirmPassword")}
          />
        </Field>

        <div className="grid gap-4 border-t border-border pt-4">
          <p className="text-sm font-medium text-foreground">
            {copy.auth.workshopSection}
          </p>
          <Field
            id="workshopName"
            label={copy.settings.workshopName}
            error={form.formState.errors.workshopName?.message}
          >
            <Input
              id="workshopName"
              autoComplete="organization"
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
        </div>

        <InlineError>{formError}</InlineError>
        {info ? <p className="text-sm text-primary">{info}</p> : null}
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.auth.submitSignUp}
        </Button>
      </form>
    </AuthCard>
  );
}

export function ForgotPasswordForm({
  initialError,
}: {
  initialError?: string | null;
}) {
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  return (
    <AuthCard
      title={copy.auth.forgotPasswordTitle}
      description={copy.auth.forgotPasswordDescription}
      footer={
        <p>
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href={routes.signIn}
          >
            {copy.auth.backToSignIn}
          </Link>
        </p>
      }
    >
      {info ? (
        <p className="text-sm text-primary">{info}</p>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) => {
            setFormError(null);
            setInfo(null);
            startTransition(async () => {
              const result = await requestPasswordReset(values);
              if (result?.error) {
                setFormError(result.error);
              }
              if (result?.info) {
                setInfo(result.info);
              }
            });
          })}
        >
          <Field
            id="email"
            label={copy.auth.email}
            error={form.formState.errors.email?.message}
          >
            <Input
              id="email"
              type="email"
              autoComplete="email"
              className={inputClass}
              {...form.register("email")}
            />
          </Field>
          <InlineError>{formError}</InlineError>
          <Button type="submit" className="h-10" disabled={pending}>
            {pending ? copy.common.loading : copy.auth.forgotPasswordSubmit}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

export function UpdatePasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<UpdatePasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  return (
    <AuthCard
      title={copy.auth.updatePasswordTitle}
      description={copy.auth.updatePasswordDescription}
      footer={
        <p>
          <Link
            className="font-medium text-primary underline-offset-4 hover:underline"
            href={routes.signIn}
          >
            {copy.auth.backToSignIn}
          </Link>
        </p>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          startTransition(async () => {
            const result = await updatePasswordFromRecovery(values);
            if (result?.error) {
              setFormError(result.error);
            }
          });
        })}
      >
        <Field
          id="password"
          label={copy.auth.password}
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("password")}
          />
        </Field>
        <Field
          id="confirmPassword"
          label={copy.auth.confirmPassword}
          error={form.formState.errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            {...form.register("confirmPassword")}
          />
        </Field>
        <InlineError>{formError}</InlineError>
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.auth.updatePasswordSubmit}
        </Button>
      </form>
    </AuthCard>
  );
}

function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-6">
      <div className="text-center">
        <p className="font-display text-3xl uppercase tracking-[0.16em] text-primary">{copy.appName}</p>
      </div>
      <Card>
        <CardHeader>
          <h1 className="font-display text-2xl leading-snug tracking-[0.04em]">
            {title}
          </h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          {children}
          <div className="text-center text-sm text-muted-foreground">{footer}</div>
        </CardContent>
      </Card>
    </div>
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
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {children}
      <InlineError>{error}</InlineError>
    </div>
  );
}
