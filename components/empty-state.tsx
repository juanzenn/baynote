import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="grid gap-3 rounded-xl border border-dashed border-border bg-card/50 px-4 py-8 text-center sm:px-6">
      <p className="font-medium">{title}</p>
      {description ? (
        <p className="mx-auto max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="pt-1">
          <Button asChild className="h-10">
            <Link href={action.href}>{action.label}</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function PageLoading({ label }: { label: string }) {
  return (
    <div
      className="mx-auto flex max-w-3xl items-center justify-center py-16 text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      {label}
    </div>
  );
}

export function PageError({
  title,
  body,
  onRetry,
  retryLabel,
}: {
  title: string;
  body: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  return (
    <div className="mx-auto grid max-w-3xl place-items-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      <Button type="button" variant="outline" className="h-10" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}

export function InlineError({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}
