import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { ListFooter } from "@/components/list-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { copy } from "@/lib/copy";
import { listMaintenanceRecords } from "@/lib/maintenance";
import { routes } from "@/lib/routes";
import { formatDateDisplay } from "@/lib/validations/maintenance";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export const metadata = { title: copy.maintenance.title };
export default async function TrabajosPage() {
  const jobs = await listMaintenanceRecords();

  return (
    <div className="page-frame">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <p className="section-label">{copy.appName}</p>
          <h1 className="font-display text-2xl uppercase tracking-[0.06em] md:text-3xl">
            {copy.maintenance.title}
          </h1>
        </div>
        <Button asChild>
          <Link href={routes.addWork}>{copy.maintenance.add}</Link>
        </Button>
      </div>

      <div className="grid gap-0">
        {jobs.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              title={copy.maintenance.emptyWorkshop}
              description={copy.empty.jobsHint}
              action={{ href: routes.addWork, label: copy.maintenance.add }}
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.maintenance.jobTitle}</TableHead>
                  <TableHead>{copy.maintenance.status}</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    {copy.maintenance.date}
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    {copy.maintenance.pickVehicle}
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    {copy.vehicles.customer}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => {
                  const dateLabel = formatDateDisplay(job.date);
                  const details = [
                    dateLabel,
                    job.vehicleLabel,
                    job.customerName,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <TableRow key={job.id}>
                      <TableCell>
                        <div className="grid gap-0.5">
                          <Link
                            href={routes.work(job.id, { from: "list" })}
                            className="font-bold underline-offset-4 hover:underline"
                          >
                            {job.title}
                          </Link>
                          <span className="numeric wrap-anywhere text-xs text-muted-foreground md:hidden">
                            {details}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            job.status === "completed" ? "default" : "secondary"
                          }
                        >
                          {copy.maintenance.statusOptions[job.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="numeric hidden text-muted-foreground sm:table-cell">
                        {dateLabel}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {job.vehicleId ? (
                          <Link
                            href={routes.vehicle(job.vehicleId)}
                            className="text-muted-foreground underline-offset-4 hover:underline"
                          >
                            {job.vehicleLabel ?? "—"}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {job.customerName ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ListFooter>
              {jobs.length} {copy.maintenance.title}
            </ListFooter>
          </>
        )}
      </div>
    </div>
  );
}
