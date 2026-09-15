import Link from "next/link";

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
    <div className="tick-frame grid gap-3 border border-dashed border-border bg-card/50 px-4 py-10 text-center sm:px-6">
      <p className="font-bold">{title}</p>
      {description ? (
        <p className="mx-auto max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="pt-1">
          <Button asChild className="mx-auto h-8">
            <Link href={action.href}>{action.label}</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Text-only loading fallback. Route loaders should prefer `PageSkeleton`. */
export function PageLoading({ label }: { label: string }) {
  return (
    <div
      className="page-frame place-items-center py-16 text-muted-foreground"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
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
    <div className="page-frame place-items-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      <Button type="button" variant="outline" className="h-10" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}
