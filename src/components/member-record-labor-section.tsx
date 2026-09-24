import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { copy } from "@/lib/copy";
import type { LaborRow } from "@/lib/labor";
import { centsToDollarString } from "@/lib/money";

function formatUsd(cents: number): string {
  return `$${centsToDollarString(cents)}`;
}

function formatDuration(minutes: number): string {
  const h = Math.trunc(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export type MemberLaborEntry = LaborRow & {
  /** Member's commission for this line (not the full labor total). */
  commissionCents: number;
};

/** Member labor list: assigned lines with per-line commission; no mutations/assignments. */
export function MemberRecordLaborSection({
  entries,
}: {
  entries: MemberLaborEntry[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.labor.section}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{copy.labor.empty}</p>
        ) : (
          <ul className="grid gap-3">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="grid gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium">{entry.description}</p>
                  <p className="numeric font-medium">
                    {formatUsd(entry.commissionCents)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  <span>
                    {copy.labor.duration}:{" "}
                    <span className="numeric text-foreground">
                      {formatDuration(entry.durationMinutes)}
                    </span>
                  </span>
                </div>
                {entry.notes ? (
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {entry.notes}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
