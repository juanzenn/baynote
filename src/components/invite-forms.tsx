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
import { signInWithInvite, signUpWithInvite } from "@/lib/actions/invite";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import {
  inviteSignInSchema,
  inviteSignUpSchema,
  type InviteSignInValues,
  type InviteSignUpValues,
} from "@/lib/validations/auth";

const inputClass = "h-10 text-base";

export function InviteAcceptForms({ token }: { token: string }) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");

  return mode === "signup" ? (
    <InviteSignUpForm token={token} onSwitch={() => setMode("signin")} />
  ) : (
    <InviteSignInForm token={token} onSwitch={() => setMode("signup")} />
  );
}

function InviteSignUpForm({
  token,
  onSwitch,
}: {
  token: string;
  onSwitch: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<InviteSignUpValues>({
    resolver: zodResolver(inviteSignUpSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      inviteToken: token,
    },
  });

  return (
    <InviteCard
      title={copy.invite.title}
      description={copy.invite.description}
      footer={
        <p>
          {copy.invite.signInInstead}{" "}
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline"
            onClick={onSwitch}
          >
            {copy.invite.acceptExisting}
          </button>
        </p>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          setInfo(null);
          startTransition(async () => {
            const result = await signUpWithInvite({
              ...values,
              inviteToken: token,
            });
            if (result?.error) {
              setFormError(result.error);
            }
            if (result?.info) {
              setInfo(result.info);
            }
          });
        })}
      >
        <input type="hidden" value={token} {...form.register("inviteToken")} />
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
        <InlineError>{formError}</InlineError>
        {info ? <p className="text-sm text-primary">{info}</p> : null}
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.invite.submit}
        </Button>
      </form>
    </InviteCard>
  );
}

function InviteSignInForm({
  token,
  onSwitch,
}: {
  token: string;
  onSwitch: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<InviteSignInValues>({
    resolver: zodResolver(inviteSignInSchema),
    defaultValues: {
      email: "",
      password: "",
      inviteToken: token,
    },
  });

  return (
    <InviteCard
      title={copy.invite.acceptExisting}
      description={copy.invite.description}
      footer={
        <p>
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline"
            onClick={onSwitch}
          >
            {copy.invite.submit}
          </button>
        </p>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null);
          startTransition(async () => {
            const result = await signInWithInvite({
              ...values,
              inviteToken: token,
            });
            if (result?.error) {
              setFormError(result.error);
            }
          });
        })}
      >
        <input type="hidden" value={token} {...form.register("inviteToken")} />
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
        <InlineError>{formError}</InlineError>
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? copy.common.loading : copy.invite.acceptExisting}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          <Link href={routes.signIn} className="underline-offset-4 hover:underline">
            {copy.auth.signIn}
          </Link>
        </p>
      </form>
    </InviteCard>
  );
}

function InviteCard({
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
    <div className="grid w-full gap-6">
      <div className="text-center">
        <p className="font-display text-3xl uppercase tracking-[0.16em] text-primary md:text-4xl">
          {copy.appName}
        </p>
      </div>
      <Card className="w-full">
        <CardHeader>
          <h1 className="font-display text-2xl leading-snug tracking-[0.04em] md:text-3xl">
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
