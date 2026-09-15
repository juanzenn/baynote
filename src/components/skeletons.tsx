import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/utils";

/** Accessible busy region: Spanish “Cargando…” for screen readers. */
export function SkeletonBusy({
  children,
  className,
  label = copy.common.loading,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      className={className}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      {children}
    </div>
  );
}

/** Full-bleed page column matching `.page-frame`. */
export function SkeletonPageFrame({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <SkeletonBusy className={cn("page-frame", className)} label={label}>
      {children}
    </SkeletonBusy>
  );
}

export function SkeletonTitle({
  className,
  wide = false,
}: {
  className?: string;
  wide?: boolean;
}) {
  return (
    <Skeleton
      className={cn("h-9", wide ? "w-56 max-w-full" : "w-40 max-w-full", className)}
    />
  );
}

export function SkeletonSectionLabel({ className }: { className?: string }) {
  return <Skeleton className={cn("h-3 w-24", className)} />;
}

export function SkeletonAction({ className }: { className?: string }) {
  return <Skeleton className={cn("h-8 w-28", className)} />;
}

/** One cell in a StatStrip-shaped grid. */
export function SkeletonStatCell({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-2 bg-background px-4 py-4", className)}>
      <Skeleton className="h-10 w-16 md:h-12" />
      <Skeleton className="h-3 w-20" />
    </div>
  );
}

/** Hairline-divided stat strip approximating {@link StatStrip}. */
export function SkeletonStatStrip({
  count = 4,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "tick-frame grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonStatCell key={index} />
      ))}
    </div>
  );
}

export function SkeletonListRow({
  className,
  columns = 3,
}: {
  className?: string;
  columns?: number;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border px-1 py-3",
        className,
      )}
    >
      <Skeleton className="h-4 w-36 max-w-[40%]" />
      {Array.from({ length: Math.max(columns - 1, 0) }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn("h-4", index === 0 ? "w-28" : "w-20")}
        />
      ))}
    </div>
  );
}

export function SkeletonListRows({
  rows = 6,
  columns = 3,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div className={cn("border-t border-border", className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonListRow key={index} columns={columns} />
      ))}
    </div>
  );
}

export function SkeletonFormField({
  multiline = false,
  className,
}: {
  multiline?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)}>
      <Skeleton className="h-3 w-28" />
      <Skeleton
        className={cn(
          "w-full border border-border bg-field",
          multiline ? "h-24" : "h-10",
        )}
      />
    </div>
  );
}

export function SkeletonFormFields({
  fields = 4,
  className,
}: {
  fields?: number;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-4", className)}>
      {Array.from({ length: fields }).map((_, index) => (
        <SkeletonFormField
          key={index}
          multiline={index === fields - 1 && fields > 2}
        />
      ))}
    </div>
  );
}

export function SkeletonDetailRow({
  wide = false,
  className,
}: {
  wide?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4",
        className,
      )}
    >
      <Skeleton className="h-4 w-24" />
      <Skeleton className={cn("h-4", wide ? "w-full max-w-sm" : "w-40")} />
    </div>
  );
}

export function SkeletonDetailSection({
  rows = 4,
  title = true,
  className,
}: {
  rows?: number;
  title?: boolean;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "tick-frame grid gap-4 border border-border bg-card px-4 py-4",
        className,
      )}
    >
      {title ? <Skeleton className="h-4 w-36" /> : null}
      <div className="grid gap-4 text-sm">
        {Array.from({ length: rows }).map((_, index) => (
          <SkeletonDetailRow key={index} wide={index === rows - 1} />
        ))}
      </div>
    </section>
  );
}

/**
 * Generic page-level loading layout: title band + stats + list rows.
 * Proves the primitive API for route `loading.tsx` consumers; module-specific
 * screens compose the same blocks in later issues.
 */
export function PageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="grid gap-2">
        <SkeletonSectionLabel />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SkeletonTitle wide />
          <SkeletonAction />
        </div>
      </div>
      <SkeletonStatStrip />
      <div className="grid gap-2">
        <Skeleton className="h-4 w-40" />
        <SkeletonListRows rows={5} columns={3} />
      </div>
    </SkeletonPageFrame>
  );
}
