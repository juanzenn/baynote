import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { copy } from "@/lib/copy";
import { routes } from "@/lib/routes";
import type { TimelineItem } from "@/lib/timeline";
import { formatDateDisplay } from "@/lib/validations/maintenance";

function shortDescription(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed.length <= 120) return trimmed;
  return `${trimmed.slice(0, 117)}…`;
}

export function VehicleTimeline({
  items,
  addWorkHref,
}: {
  items: TimelineItem[];
  addWorkHref?: string;
}) {
  return (
    <Card className="sm:col-span-2">
      <CardHeader>
        <CardTitle>{copy.vehicles.timeline}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            title={copy.maintenance.empty}
            description={copy.empty.recordsHint}
            action={
              addWorkHref
                ? { href: addWorkHref, label: copy.vehicles.addWork }
                : undefined
            }
          />
        ) : (
          <ul className="grid gap-3">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={routes.work(item.id)}
                  className="grid gap-2 rounded-lg border border-border px-3 py-3 hover:bg-muted/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="grid gap-1">
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDateDisplay(item.date)}
                        {" · "}
                        <span className="numeric">
                          {item.km.toLocaleString("es-VE")} km
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="outline">
                        {copy.maintenance.statusOptions[item.status]}
                      </Badge>
                      <p className="numeric text-sm font-medium">
                        {item.totalDisplay}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{copy.photos.count(item.photoCount)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {shortDescription(item.description)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function LastServiceCard({ item }: { item: TimelineItem | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{copy.vehicles.lastService}</CardTitle>
      </CardHeader>
      <CardContent>
        {item ? (
          <Link href={routes.work(item.id)} className="grid gap-1 hover:underline">
            <p className="font-medium">{item.title}</p>
            <p className="text-sm text-muted-foreground">
              {formatDateDisplay(item.date)}
              {" · "}
              <span className="numeric">
                {item.km.toLocaleString("es-VE")} km
              </span>
            </p>
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">
            {copy.vehicles.emptySection}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
