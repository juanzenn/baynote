import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

function Busy({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className}
      role="status"
      aria-busy="true"
      aria-label={copy.common.loading}
    >
      {children}
    </div>
  );
}

function PageFrame({
  children,
  width = "3xl",
}: {
  children: ReactNode;
  width?: "3xl" | "xl";
}) {
  return (
    <Busy
      className={cn(
        "mx-auto grid gap-6",
        width === "xl" ? "max-w-xl" : "max-w-3xl",
      )}
    >
      {children}
    </Busy>
  );
}

function ActionSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 w-32 rounded-lg", className)} />;
}

function FormFieldSkeleton({
  multiline = false,
}: {
  multiline?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-4 w-28" />
      <Skeleton
        className={cn("w-full rounded-lg", multiline ? "h-24" : "h-10")}
      />
    </div>
  );
}

function DetailRowSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className={cn("h-4", wide ? "w-full max-w-sm" : "w-40")} />
    </div>
  );
}

export function DataTableSkeleton({
  headers,
  rows = 6,
}: {
  headers: readonly string[];
  rows?: number;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((header) => (
              <TableHead key={header}>{header}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, row) => (
            <TableRow key={row}>
              {headers.map((header, index) => (
                <TableCell key={header}>
                  <Skeleton
                    className={cn("h-4", index === 0 ? "w-36" : "w-24")}
                  />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function DetailHeaderSkeleton({
  actions = 2,
  subtitle = true,
}: {
  actions?: number;
  subtitle?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-2">
        <Skeleton className="h-5 w-36" />
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        {subtitle ? <Skeleton className="h-4 w-40" /> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: actions }).map((_, index) => (
          <ActionSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function DetailCardSkeleton({
  title,
  rows = 4,
}: {
  title?: string;
  rows?: number;
}) {
  return (
    <Card>
      <CardHeader>
        {title ? (
          <CardTitle>{title}</CardTitle>
        ) : (
          <Skeleton className="h-5 w-40" />
        )}
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        {Array.from({ length: rows }).map((_, index) => (
          <DetailRowSkeleton key={index} wide={index === rows - 1} />
        ))}
      </CardContent>
    </Card>
  );
}

export function LineItemsCardSkeleton({
  title,
  rows = 3,
}: {
  title: string;
  rows?: number;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        <ActionSkeleton className="h-9 w-36" />
      </CardHeader>
      <CardContent className="grid gap-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-3"
          >
            <div className="grid gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function CostSummaryCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.cost.section}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.cost.parts}</p>
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <p className="text-muted-foreground">{copy.cost.labor}</p>
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
          <p className="font-medium">{copy.cost.total}</p>
          <Skeleton className="h-6 w-20" />
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardStatsSkeleton() {
  const labels = [
    copy.dashboard.customers,
    copy.dashboard.vehicles,
    copy.dashboard.jobsThisMonth,
    copy.dashboard.upcomingService,
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {labels.map((label) => (
        <Card key={label} size="sm">
          <CardHeader className="pb-0">
            <CardTitle className="text-muted-foreground font-normal">
              {label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Skeleton className="h-9 w-12" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function DashboardRecentSkeleton() {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-medium">{copy.dashboard.recentTitle}</h2>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: 4 }).map((_, index) => (
          <li
            key={index}
            className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3"
          >
            <div className="grid min-w-0 gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-52" />
            </div>
            <div className="flex shrink-0 items-baseline gap-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-14" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DashboardHeader() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-medium">{copy.dashboard.title}</h1>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="h-10">
          <Link href={routes.customerNew}>{copy.dashboard.addCustomer}</Link>
        </Button>
        <Button asChild className="h-10">
          <Link href={routes.addWork}>{copy.dashboard.addWork}</Link>
        </Button>
      </div>
    </div>
  );
}

export function DashboardPageSkeleton() {
  return (
    <PageFrame>
      <DashboardHeader />
      <DashboardStatsSkeleton />
      <DashboardRecentSkeleton />
    </PageFrame>
  );
}

export function CustomersListHeader({
  showArchived = false,
}: {
  showArchived?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-medium">{copy.customers.title}</h1>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="h-10">
          <Link
            href={
              showArchived
                ? routes.customers
                : `${routes.customers}?archivados=1`
            }
          >
            {showArchived
              ? copy.customers.showActive
              : copy.customers.showArchived}
          </Link>
        </Button>
        {!showArchived ? (
          <Button asChild className="h-10">
            <Link href={routes.customerNew}>{copy.customers.add}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function CustomersTableSkeleton() {
  return (
    <DataTableSkeleton
      headers={[
        copy.customers.name,
        copy.customers.phone,
        copy.customers.email,
      ]}
    />
  );
}

export function CustomersListPageSkeleton() {
  return (
    <PageFrame>
      <CustomersListHeader />
      <CustomersTableSkeleton />
    </PageFrame>
  );
}

export function VehiclesListHeader({
  showArchived = false,
}: {
  showArchived?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-medium">{copy.vehicles.title}</h1>
      <Button asChild variant="outline" className="h-10">
        <Link
          href={
            showArchived ? routes.vehicles : `${routes.vehicles}?archivados=1`
          }
        >
          {showArchived
            ? copy.vehicles.showActive
            : copy.vehicles.showArchived}
        </Link>
      </Button>
    </div>
  );
}

export function VehiclesTableSkeleton() {
  return (
    <DataTableSkeleton
      headers={[
        copy.vehicles.title,
        copy.vehicles.customer,
        copy.vehicles.registration,
        copy.vehicles.currentKm,
      ]}
    />
  );
}

export function VehiclesListPageSkeleton() {
  return (
    <PageFrame>
      <VehiclesListHeader />
      <VehiclesTableSkeleton />
    </PageFrame>
  );
}

export function CustomerVehiclesCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="grid gap-2">
          <CardTitle>{copy.customers.vehicles}</CardTitle>
          <Skeleton className="h-4 w-24" />
        </div>
        <ActionSkeleton />
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <li
              key={index}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-3"
            >
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-4 w-24" />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function CustomerDetailPageSkeleton() {
  return (
    <PageFrame>
      <DetailHeaderSkeleton subtitle={false} />
      <DetailCardSkeleton title={copy.customers.detail} rows={5} />
      <CustomerVehiclesCardSkeleton />
    </PageFrame>
  );
}

export function VehicleCoverSkeleton() {
  return (
    <Card className="overflow-hidden p-0">
      <Skeleton className="h-56 w-full rounded-none" />
    </Card>
  );
}

export function VehicleHistorySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{copy.vehicles.lastService}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-32" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {copy.vehicles.upcomingService}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{copy.vehicles.totalCost}</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-24" />
        </CardContent>
      </Card>
      <Card className="sm:col-span-2">
        <CardHeader>
          <CardTitle>{copy.vehicles.timeline}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <li
                key={index}
                className="grid gap-2 rounded-lg border border-border px-3 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <div className="grid justify-items-end gap-2">
                    <Skeleton className="h-6 w-20 rounded-full" />
                    <Skeleton className="h-4 w-14" />
                  </div>
                </div>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-full" />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export function VehicleDetailPageSkeleton() {
  return (
    <PageFrame>
      <DetailHeaderSkeleton actions={3} />
      <VehicleCoverSkeleton />
      <DetailCardSkeleton title={copy.vehicles.title} rows={6} />
      <VehicleHistorySkeleton />
    </PageFrame>
  );
}

export function PhotosCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{copy.photos.section}</CardTitle>
        <Skeleton className="h-4 w-16" />
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="grid gap-3">
          <Skeleton className="h-4 w-20" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="aspect-[4/3] w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="grid gap-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

export function WorkDetailPageSkeleton() {
  return (
    <PageFrame>
      <DetailHeaderSkeleton actions={3} />
      <DetailCardSkeleton title={copy.maintenance.detail} rows={5} />
      <LineItemsCardSkeleton title={copy.parts.section} />
      <LineItemsCardSkeleton title={copy.labor.section} />
      <CostSummaryCardSkeleton />
      <PhotosCardSkeleton />
    </PageFrame>
  );
}

function FormPageChrome({
  title,
  cancelHref,
  cancelLabel,
}: {
  title: string;
  cancelHref: string;
  cancelLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-medium">{title}</h1>
      <Button asChild variant="outline" className="h-10">
        <Link href={cancelHref}>{cancelLabel}</Link>
      </Button>
    </div>
  );
}

export function CustomerFormPageSkeleton({
  title = copy.customers.add,
}: {
  title?: string;
}) {
  return (
    <PageFrame width="xl">
      <FormPageChrome
        title={title}
        cancelHref={routes.customers}
        cancelLabel={copy.customers.backToList}
      />
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton multiline />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </CardContent>
      </Card>
    </PageFrame>
  );
}

export function VehicleFormPageSkeleton({
  title = copy.vehicles.add,
}: {
  title?: string;
}) {
  return (
    <PageFrame width="xl">
      <FormPageChrome
        title={title}
        cancelHref={routes.vehicles}
        cancelLabel={copy.common.cancel}
      />
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormFieldSkeleton />
            <FormFieldSkeleton />
          </div>
          <FormFieldSkeleton />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormFieldSkeleton />
            <FormFieldSkeleton />
          </div>
          <FormFieldSkeleton />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormFieldSkeleton />
            <FormFieldSkeleton />
          </div>
          <FormFieldSkeleton multiline />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </CardContent>
      </Card>
    </PageFrame>
  );
}

export function MaintenanceFormPageSkeleton({
  title = copy.maintenance.add,
}: {
  title?: string;
}) {
  return (
    <PageFrame width="xl">
      <FormPageChrome
        title={title}
        cancelHref={routes.vehicles}
        cancelLabel={copy.common.cancel}
      />
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton multiline />
          <FormFieldSkeleton />
          <FormFieldSkeleton multiline />
          <FormFieldSkeleton multiline />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </CardContent>
      </Card>
    </PageFrame>
  );
}

export function SettingsPageSkeleton() {
  return (
    <PageFrame width="xl">
      <div>
        <h1 className="text-3xl font-medium">{copy.settings.title}</h1>
        <Skeleton className="mt-2 h-4 w-56" />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{copy.settings.workshop}</CardTitle>
          <Skeleton className="h-4 w-full max-w-sm" />
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{copy.settings.passwordSection}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <FormFieldSkeleton />
          <Skeleton className="h-10 w-48 rounded-lg" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{copy.settings.account}</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-10 w-32 rounded-lg" />
        </CardContent>
      </Card>
    </PageFrame>
  );
}

export function AuthPageSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <Busy className="grid gap-6">
      <div className="text-center">
        <p className="font-display text-3xl text-primary">{copy.appName}</p>
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full" />
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="grid gap-4">
            {Array.from({ length: fields }).map((_, index) => (
              <FormFieldSkeleton key={index} />
            ))}
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <Skeleton className="mx-auto h-4 w-48" />
        </CardContent>
      </Card>
    </Busy>
  );
}

export function GenericPageSkeleton() {
  return (
    <PageFrame>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-9 w-40" />
        <ActionSkeleton />
      </div>
      <DetailCardSkeleton rows={4} />
    </PageFrame>
  );
}
