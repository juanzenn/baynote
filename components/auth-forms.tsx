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
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "@/lib/actions/auth";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  signInSchema,
  signUpSchema,
  type SignInValues,
  type SignUpValues,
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
        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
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
    defaultValues: { email: "", password: "", confirmPassword: "" },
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
        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
        {info ? <p className="text-sm text-primary">{info}</p> : null}
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.auth.submitSignUp}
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
        <p className="font-display text-3xl text-primary">{copy.appName}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-2xl">{title}</CardTitle>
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
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}
