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

/** Narrow form column matching CustomerForm / VehicleForm chrome. */
export function SkeletonFormPageChrome({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className,
      )}
    >
      <SkeletonTitle wide />
      <SkeletonAction />
    </div>
  );
}

export function SkeletonFormCard({
  fields = 5,
  className,
}: {
  fields?: number;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "tick-frame grid gap-4 border border-border bg-card px-4 py-4",
        className,
      )}
    >
      <Skeleton className="h-4 w-36" />
      <SkeletonFormFields fields={fields} />
      <Skeleton className="h-10 w-32" />
    </section>
  );
}

/** `/clientes` list: title band, filter toolbar, row placeholders. */
export function CustomersListPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <SkeletonSectionLabel />
          <SkeletonTitle wide />
        </div>
        <SkeletonAction />
      </div>

      <div className="grid gap-0">
        <div className="flex flex-wrap items-center gap-1.5 border-y border-border py-2">
          <Skeleton className="h-7 w-24 border border-border" />
          <Skeleton className="h-7 w-28 border border-border" />
        </div>
        <SkeletonListRows rows={6} columns={4} />
        <Skeleton className="mt-2 h-3 w-28" />
      </div>
    </SkeletonPageFrame>
  );
}

/** `/clientes/nuevo` and `/clientes/[id]/editar`. */
export function CustomerFormPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy
      className={cn("mx-auto grid max-w-xl gap-6", className)}
      label={label}
    >
      <SkeletonFormPageChrome />
      <SkeletonFormCard fields={6} />
    </SkeletonBusy>
  );
}

/** `/clientes/[id]` detail: header, stats, contact + vehicles sections. */
export function CustomerDetailPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <Skeleton className="h-4 w-32" />
          <SkeletonSectionLabel />
          <div className="flex flex-wrap items-center gap-3">
            <SkeletonTitle wide />
            <Skeleton className="h-6 w-20" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SkeletonAction />
          <SkeletonAction />
        </div>
      </div>

      <SkeletonStatStrip count={2} className="sm:grid-cols-2" />
      <SkeletonDetailSection rows={4} />

      <section className="tick-frame grid gap-4 border border-border bg-card px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-24" />
          </div>
          <SkeletonAction />
        </div>
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2.5"
            >
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </section>
    </SkeletonPageFrame>
  );
}

/** `/clientes/[id]/vehiculos/nuevo` form skeleton. */
export function CustomerVehicleFormPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy
      className={cn("mx-auto grid max-w-xl gap-6", className)}
      label={label}
    >
      <SkeletonFormPageChrome />
      <SkeletonFormCard fields={8} />
    </SkeletonBusy>
  );
}

/** `/vehiculos` list: title band, filter toolbar, row placeholders. */
export function VehiclesListPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="grid gap-1">
        <SkeletonSectionLabel />
        <SkeletonTitle wide />
      </div>

      <div className="grid gap-0">
        <div className="flex flex-wrap items-center gap-1.5 border-y border-border py-2">
          <Skeleton className="h-7 w-24 border border-border" />
          <Skeleton className="h-7 w-28 border border-border" />
        </div>
        <SkeletonListRows rows={6} columns={4} />
        <Skeleton className="mt-2 h-3 w-28" />
      </div>
    </SkeletonPageFrame>
  );
}

/** `/vehiculos/[id]/editar` (and shared VehicleForm chrome). */
export function VehicleFormPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy
      className={cn("mx-auto grid max-w-xl gap-6", className)}
      label={label}
    >
      <SkeletonFormPageChrome />
      <SkeletonFormCard fields={8} />
    </SkeletonBusy>
  );
}

/**
 * `/vehiculos/[id]` detail: header, stats, cover, condition, identity,
 * and timeline / upcoming placeholders.
 */
export function VehicleDetailPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-7 w-28" />
          <div className="flex flex-wrap items-center gap-3">
            <SkeletonTitle wide />
            <Skeleton className="h-6 w-20" />
          </div>
          <Skeleton className="h-4 w-44" />
        </div>
        <div className="flex flex-wrap gap-2">
          <SkeletonAction />
          <SkeletonAction />
          <SkeletonAction />
        </div>
      </div>

      <SkeletonStatStrip count={3} className="sm:grid-cols-3" />

      <Skeleton className="h-48 w-full border border-border md:h-72" />

      <section className="tick-frame grid gap-4 border border-border bg-card px-4 py-4">
        <div className="grid gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-3 w-24" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[4/3] w-full" />
          ))}
        </div>
      </section>

      <SkeletonDetailSection rows={6} />

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="tick-frame grid gap-3 border border-border bg-card px-4 py-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-28" />
        </section>
        <section className="tick-frame grid gap-3 border border-border bg-card px-4 py-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-28" />
        </section>
        <section className="tick-frame grid gap-3 border border-border bg-card px-4 py-4 sm:col-span-2">
          <Skeleton className="h-4 w-28" />
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 last:border-b-0"
            >
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </section>
      </div>
    </SkeletonPageFrame>
  );
}

/** Line-item list region for parts / labor on job detail. */
export function SkeletonLineItemsSection({
  className,
}: {
  className?: string;
}) {
  return (
    <section
      className={cn(
        "tick-frame grid gap-4 border border-border bg-card px-4 py-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-4 w-28" />
        <SkeletonAction />
      </div>
      <div className="grid gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="grid gap-2 border border-border px-3 py-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Photo gallery + uploader placeholder on job detail. */
export function SkeletonPhotosSection({
  className,
}: {
  className?: string;
}) {
  return (
    <section
      className={cn(
        "tick-frame grid gap-6 border border-border bg-card px-4 py-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="grid gap-3">
        <Skeleton className="h-3 w-20" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[4/3] w-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-10 w-full border border-border" />
        <Skeleton className="h-10 w-40" />
      </div>
    </section>
  );
}

/**
 * `/trabajos` list: title band + CTA, table-header chrome, row placeholders.
 * (No filter toolbar — the loaded list has none.)
 */
export function JobsListPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <SkeletonSectionLabel />
          <SkeletonTitle wide />
        </div>
        <SkeletonAction />
      </div>

      <div className="grid gap-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-border px-1 py-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="hidden h-3 w-20 sm:block" />
          <Skeleton className="hidden h-3 w-28 md:block" />
          <Skeleton className="hidden h-3 w-24 lg:block" />
        </div>
        <SkeletonListRows rows={6} columns={5} />
        <Skeleton className="mt-2 h-3 w-28" />
      </div>
    </SkeletonPageFrame>
  );
}

/** `/agregar-trabajo` and `/trabajos/[id]/editar`. */
export function MaintenanceFormPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy
      className={cn("mx-auto grid max-w-xl gap-6", className)}
      label={label}
    >
      <SkeletonFormPageChrome />
      <SkeletonFormCard fields={10} />
    </SkeletonBusy>
  );
}

/**
 * `/trabajos/[id]` detail: header, summary, parts/labor columns, cost,
 * and photo-area placeholders.
 */
export function WorkDetailPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="grid gap-2">
          <Skeleton className="h-4 w-32" />
          <div className="flex flex-wrap items-center gap-3">
            <SkeletonTitle wide />
            <Skeleton className="h-6 w-24" />
          </div>
          <Skeleton className="h-4 w-44" />
        </div>
        <div className="flex flex-wrap gap-2">
          <SkeletonAction />
          <SkeletonAction />
          <SkeletonAction />
        </div>
      </div>

      <SkeletonDetailSection rows={5} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SkeletonLineItemsSection />
        <SkeletonLineItemsSection />
      </div>

      <section className="tick-frame grid gap-3 border border-border bg-card px-4 py-4">
        <Skeleton className="h-4 w-36" />
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </section>

      <SkeletonPhotosSection />
    </SkeletonPageFrame>
  );
}

/** Quick-action tile strip approximating {@link DashboardQuickActions}. */
export function SkeletonQuickActions({
  className,
}: {
  className?: string;
}) {
  return (
    <section
      className={cn(
        "tick-frame grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-3",
        className,
      )}
    >
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="grid min-h-28 content-between gap-3 bg-background px-4 py-5"
        >
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-4 w-36" />
        </div>
      ))}
    </section>
  );
}

/** Recent-activity rows approximating the Inicio completed-jobs list. */
export function SkeletonRecentActivityRows({
  rows = 5,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "divide-y divide-border border-b border-border",
        className,
      )}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <li
          key={index}
          className="flex flex-wrap items-baseline justify-between gap-2 px-1 py-2.5"
        >
          <div className="grid min-w-0 gap-1">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <div className="flex shrink-0 items-baseline gap-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * `/inicio` dashboard: title, quick-action tiles, stat strip, and
 * recent-activity list placeholders.
 */
export function DashboardInicioPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonPageFrame className={className} label={label}>
      <SkeletonTitle wide className="h-8 md:h-9" />
      <SkeletonQuickActions />
      <SkeletonStatStrip count={4} />
      <section className="grid gap-0">
        <div className="border-b border-border pb-2">
          <Skeleton className="h-4 w-40" />
        </div>
        <SkeletonRecentActivityRows />
      </section>
    </SkeletonPageFrame>
  );
}

/**
 * Numbered settings band matching {@link SettingsSection} chrome:
 * dark index header + bordered body with form-field placeholders.
 */
export function SkeletonSettingsSection({
  fields = 3,
  twoColumn = true,
  className,
}: {
  fields?: number;
  twoColumn?: boolean;
  className?: string;
}) {
  return (
    <section className={cn("border border-border", className)}>
      <div className="flex items-baseline gap-3 bg-foreground px-4 py-3">
        <Skeleton className="h-8 w-10 bg-background/25" />
        <div className="grid gap-1">
          <Skeleton className="h-4 w-32 bg-background/25" />
          <Skeleton className="h-3 w-40 bg-background/20" />
        </div>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        {Array.from({ length: fields }).map((_, index) => (
          <SkeletonFormField
            key={index}
            className={
              twoColumn && index === 0 && fields >= 3 ? "sm:col-span-2" : undefined
            }
          />
        ))}
        <Skeleton className="h-9 w-32 sm:col-span-2" />
      </div>
    </section>
  );
}

/** Internal Ajustes nav strip (mobile tabs / desktop side list). */
export function SkeletonSettingsNav({ className }: { className?: string }) {
  return (
    <nav
      aria-hidden
      className={cn("border border-border md:self-start", className)}
    >
      <ul className="flex md:flex-col">
        {Array.from({ length: 3 }).map((_, index) => (
          <li
            key={index}
            className="flex min-w-[7rem] items-baseline gap-2 border-border px-3 py-2.5 md:w-full md:border-b md:last:border-b-0"
          >
            <Skeleton className="h-5 w-6" />
            <Skeleton className="h-3 w-16" />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Active Ajustes pane only (used while a section route loads under the layout).
 */
export function SettingsAjustesSectionSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy className={cn("grid gap-5", className)} label={label}>
      <SkeletonSettingsSection fields={3} />
    </SkeletonBusy>
  );
}

/**
 * Full `/ajustes` shell: title band, section nav, and one settings pane.
 */
export function SettingsAjustesPageSkeleton({
  label = copy.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <SkeletonBusy
      className={cn("mx-auto grid w-full max-w-5xl gap-5", className)}
      label={label}
    >
      <div className="grid gap-2 border-b border-border pb-4">
        <SkeletonTitle wide className="h-8 md:h-9" />
        <Skeleton className="h-3 w-48" />
      </div>
      <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:items-start">
        <SkeletonSettingsNav />
        <div className="grid min-w-0 gap-5">
          <SkeletonSettingsSection fields={3} />
        </div>
      </div>
    </SkeletonBusy>
  );
}
